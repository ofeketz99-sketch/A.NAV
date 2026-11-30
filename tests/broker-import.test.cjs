'use strict';
// Broker import (v058): trade logs in layouts the site has never seen. Every file here is made up: the layouts
// imitate common broker exports (an Israeli broker in Hebrew, Interactive Brokers sections, a US broker CSV),
// but no symbol, amount or date comes from a real account.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..','scripts/src',f),'utf8');
const ctx=vm.createContext({Date,Math,Number,String,Object,Array,Set,JSON,TextDecoder,Uint8Array,DataView,Blob,Response,DecompressionStream,Error,RegExp});
vm.runInContext(read('97-portfolio-engine.js')+read('97-broker-import.js')+read('97-excel-import.js')+'\nthis.E=PortfolioEngine;this.B=BrokerImport;this.X=ExcelImport;',ctx);
const {E,B,X}=ctx;
const empty=()=>E.normalize(null);
const sheet=(name,rows)=>({name,rows:rows.map((r,i)=>({n:i+1,cells:r.map(v=>({v:v===undefined?null:v}))}))});
const text=(name,s)=>X.readFile(name,new TextEncoder().encode(s).buffer);
const J=x=>JSON.parse(JSON.stringify(x));
const recs=sh=>sh.rows.filter(r=>r.record).map(r=>r.record);
const serial=iso=>(Date.parse(iso+'T00:00:00Z')-Date.UTC(1899,11,30))/864e5;

// An Israeli broker: title lines above the table, Hebrew headers, Tel Aviv prices in agorot,
// a security number instead of a ticker, US trades in dollars, deposits and a dividend in the same log.
const IL=[['דוח תנועות בחשבון'],['חשבון: 000-00000'],['תקופה: 01/01/2026 - 30/06/2026'],[],
 ['תאריך עסקה','תאריך ערך','סוג פעולה','שם נייר','מספר נייר','כמות','שער','עמלה','תמורה נטו','מטבע'],
 ['05/01/2026','07/01/2026','הפקדה','',null,null,null,null,20000,'ש"ח'],
 ['12/01/2026','14/01/2026','קניה','חברה לדוגמה בע"מ','1234567',100,1250,7,1257,'ש"ח'],
 ['15/01/2026','16/01/2026','קנייה','ALPHA CORP (ALFA)','US0000000001',10,50.5,7.5,512.5,'דולר'],
 ['20/02/2026','21/02/2026','מכירה','ALPHA CORP (ALFA)','US0000000001',4,60,7.5,232.5,'דולר'],
 ['25/02/2026','25/02/2026','דיבידנד','ALPHA CORP (ALFA)','US0000000001',null,null,null,3.2,'דולר'],
 ['01/03/2026','03/03/2026','מכירה','חברה לדוגמה בע"מ','1234567',100,1300,7,1293,'ש"ח'],
 ['02/03/2026','02/03/2026','משיכה','',null,null,null,null,-5000,'ש"ח'],
 ['10/03/2026','10/03/2026','העברת ני"ע','BETA INC (BTA)','US0000000002',5,null,null,null,'דולר'],
 ['סה"כ',null,null,null,null,null,null,21.5,null,null]];

test('Israeli broker: title lines skipped, header found, every column understood',()=>{
 const a=B.analyze(sheet('תנועות',IL));
 assert.equal(a.mapping.headerRow,5);
 const r=a.mapping.roles;
 assert.deepEqual([r.date,r.settle,r.side,r.name,r.secid,r.qty,r.price,r.amount,r.currency],[0,1,2,3,4,5,6,8,9]);
 assert.deepEqual(J(r.fee),[7]);
 assert.equal(a.mapping.dateOrder,'dmy');
 assert.equal(a.ok,true);
});

test('Israeli broker: agorot converted, security number as symbol, cash rows, transfer skipped',()=>{
 const p=X.plan(empty(),{sheets:[sheet('תנועות',IL)]}),sh=p.sheets[0];
 assert.equal(sh.kind,'broker');
 const t=recs(sh);
 assert.equal(t.map(x=>x.type+':'+(x.symbol||x.currency)).join(),'deposit:ILS,buy:1234567,buy:ALFA,sell:ALFA,dividend:ALFA,sell:1234567,withdrawal:ILS');
 const il=t.find(x=>x.symbol==='1234567'&&x.type==='buy');
 assert.equal(il.price,12.5);assert.equal(il.fee,7);
 assert.equal(p.instruments['1234567'].market,'TASE');
 assert.equal(p.instruments['1234567'].name,'חברה לדוגמה בע"מ');
 assert.equal(p.instruments.ALFA.market,'US');
 assert.equal(t.find(x=>x.type==='dividend').symbol,'ALFA');
 assert.equal(t.find(x=>x.type==='withdrawal').amount,5000);
 const skip=sh.rows.find(r=>r.status==='skip');assert.match(skip.message,/העברת ניירות/);
 assert.match(sh.notes.join(' '),/באגורות/);
 // The whole log computes: the Tel Aviv round trip nets what the broker shows, 1,293 − 1,257 = ₪36 (in agorot: 3,600).
 const r=E.compute(X.merge(empty(),p).state,{},{today:'2026-06-30'});
 assert.equal(r.trades.find(x=>x.symbol==='1234567').net,3600);
 assert.equal(r.issues.length,0);
});

// Interactive Brokers activity statement: sections, signed quantities, SubTotal and ClosedLot lines, forex trades.
const IBKR=[
 'Statement,Header,Field Name,Field Value',
 'Statement,Data,BrokerName,Interactive Brokers',
 'Statement,Data,Period,"January 1, 2026 - June 30, 2026"',
 'Trades,Header,DataDiscriminator,Asset Category,Currency,Symbol,Date/Time,Quantity,T. Price,C. Price,Proceeds,Comm/Fee,Basis,Realized P/L,MTM P/L,Code',
 'Trades,Data,Order,Stocks,USD,GAMA,"2026-01-06, 10:31:02",20,100.25,101,-2005,-1,2006,0,15,O',
 'Trades,Data,Order,Stocks,USD,GAMA,"2026-02-10, 15:02:11",-20,110,109.5,2200,-1.05,-2006,192.95,-10,C',
 'Trades,Data,ClosedLot,Stocks,USD,GAMA,2026-01-06,20,100.25,,,,2006,,,',
 'Trades,SubTotal,,Stocks,USD,GAMA,,0,,,195,-2.05,0,192.95,5,',
 'Trades,Data,Order,Stocks,USD,DELT,"2026-03-02, 09:45:00",7,30.5,30,-213.5,-0.35,213.85,0,-3.5,O',
 'Trades,Data,Order,Equity and Index Options,USD,GAMA 20MAR26 120 C,"2026-03-03, 10:00:00",1,2.5,2,-250,-0.7,250.7,0,0,O',
 'Trades,Total,,Stocks,USD,,,,,,,-3.4,,,,',
 'Trades,Header,DataDiscriminator,Asset Category,Currency,Symbol,Date/Time,Quantity,T. Price,C. Price,Proceeds,Comm in USD,MTM in USD,Code',
 'Trades,Data,Order,Forex,ILS,USD.ILS,"2026-01-05, 09:00:00",3000,3.6,3.6,-10800,-2,0,',
 'Deposits & Withdrawals,Header,Currency,Settle Date,Description,Amount',
 'Deposits & Withdrawals,Data,USD,2026-01-05,Electronic Fund Transfer,5000',
 'Deposits & Withdrawals,Data,USD,2026-04-01,Disbursement Initiated by Account Holder,-500',
 'Deposits & Withdrawals,Data,Total,,,4500',
 'Dividends,Header,Currency,Date,Description,Amount',
 'Dividends,Data,USD,2026-03-15,DELT(US0000000003) Cash Dividend USD 0.10 per Share (Ordinary Dividend),0.7',
 'Dividends,Data,Total,,,0.7',
 'Withholding Tax,Header,Currency,Date,Description,Amount,Code',
 'Withholding Tax,Data,USD,2026-03-15,DELT(US0000000003) Cash Dividend USD 0.10 per Share - US Tax,-0.18,',
 'Open Positions,Header,DataDiscriminator,Asset Category,Currency,Symbol,Quantity,Mult,Cost Price,Cost Basis,Close Price,Value',
 'Open Positions,Data,Summary,Stocks,USD,DELT,7,1,30.55,213.85,31,217'].join('\r\n');

test('Interactive Brokers: one table per section; trades, deposits, dividends and tax recognised',async()=>{
 const wb=await text('U0000000_2026.csv',IBKR);
 assert.deepEqual(J(wb.sheets.map(s=>s.name)),['Statement','Trades','Trades 2','Deposits & Withdrawals','Dividends','Withholding Tax','Open Positions']);
 const p=X.plan(empty(),wb);
 assert.deepEqual(J(p.sheets.map(s=>s.kind)),[null,'broker','broker','broker','broker','broker',null]);
 const tr=p.sheets[1];
 assert.equal(recs(tr).map(x=>x.type+':'+x.symbol+':'+x.qty+'@'+x.price+'+'+x.fee).join(),'buy:GAMA:20@100.25+1,sell:GAMA:20@110+1.05,buy:DELT:7@30.5+0.35');
 assert.match(tr.rows.find(r=>r.status==='skip').message,/אופציות/);
 assert.match(p.sheets[2].rows[0].message,/מט״ח/);
 assert.equal(recs(p.sheets[3]).map(x=>x.type+':'+x.amount+':'+x.currency).join(),'deposit:5000:USD,withdrawal:500:USD');
 assert.equal(recs(p.sheets[4]).map(x=>x.type+':'+x.amount+':'+x.symbol).join(),'dividend:0.7:DELT');
 assert.equal(recs(p.sheets[5]).map(x=>x.type+':'+x.amount+':'+x.note).join(),'fee:0.18:מס');
 const r=E.compute(X.merge(empty(),p).state,{},{today:'2026-06-30'});
 assert.equal(r.trades.find(t=>t.symbol==='GAMA').net,Math.round((2200-1.05-2005-1)*100));
 assert.equal(r.issues.length,0);
});

test('importing the same broker file again adds nothing, even under another file name',async()=>{
 const first=X.merge(empty(),X.plan(empty(),await text('a.csv',IBKR))).state;
 const again=X.plan(first,await text('b.csv',IBKR));
 assert.equal(X.merge(first,again).counts.transactions,0);
 assert.ok(again.sheets.filter(s=>s.kind).every(s=>s.rows.every(r=>r.status!=='new')));
});

// A US broker CSV: semicolons, quoted money with $ and thousands, brackets for negatives, month/day dates.
const US=['"Transactions for account XXXX-1234 as of 06/30/2026"',
 '"Date";"Action";"Symbol";"Description";"Quantity";"Price";"Fees & Comm";"Amount"',
 '"01/05/2026";"Buy";"EPSI";"EPSILON SYSTEMS";"1,000";"$12.40";"$0.00";"($12,400.00)"',
 '"01/22/2026";"Sell";"EPSI";"EPSILON SYSTEMS";"400";"$15.10";"$0.02";"$6,039.98"',
 '"02/03/2026";"Qualified Dividend";"EPSI";"EPSILON SYSTEMS";"";"";"";"$6.00"',
 '"02/04/2026";"MoneyLink Transfer";"";"Tfr BANK";"";"";"";"$10,000.00"',
 '"Transactions Total";"";"";"";"";"";"";"$3,646.00"'].join('\n');

test('US broker CSV: delimiter, money formats and month/day dates',async()=>{
 const p=X.plan(empty(),await text('history.csv',US)),sh=p.sheets[0];
 assert.equal(sh.kind,'broker');
 assert.equal(sh.analysis.mapping.dateOrder,'mdy');
 assert.equal(recs(sh).map(x=>x.date+':'+x.type+':'+(x.qty??x.amount)).join(),'2026-01-05:buy:1000,2026-01-22:sell:400,2026-02-03:dividend:6,2026-02-04:deposit:10000');
 assert.equal(recs(sh)[1].fee,0.02);
 assert.equal(p.instruments.EPSI.name,'EPSILON SYSTEMS');
});

test('no usable headers: columns found from the values (quantity × price = amount), side from the sign',()=>{
 const rows=[['col1','col2','col3','col4','col5'],
  [serial('2026-01-05'),'ZETA',10,25.5,-255],[serial('2026-01-09'),'ZETA',10,27,270],[serial('2026-02-01'),'OMEG',3,410.1,-1230.3],[serial('2026-02-11'),'OMEG',3,400,1200]];
 const a=B.analyze(sheet('Sheet1',rows));
 assert.equal(a.proof,true);
 assert.deepEqual([a.mapping.roles.date,a.mapping.roles.symbol,a.mapping.roles.qty,a.mapping.roles.price,a.mapping.roles.amount],[0,1,2,3,4]);
 const sh=X.plan(empty(),{sheets:[sheet('Sheet1',rows)]}).sheets[0];
 assert.equal(recs(sh).map(x=>x.type).join(),'buy,sell,buy,sell');
 assert.equal(recs(sh)[0].fee,0);
});

test('the user can change any column, the date order and the agorot setting',()=>{
 const wb={sheets:[sheet('תנועות',IL)]};
 const auto=X.plan(empty(),wb).sheets[0].analysis.mapping;
 // Use the settlement date instead of the trade date, read dates month/day, and say prices are already in shekels.
 const roles=JSON.parse(JSON.stringify(auto.roles));roles.date=1;delete roles.settle;
 const p=X.plan(empty(),wb,null,{mappings:{'תנועות':{...auto,roles,dateOrder:'dmy',agorot:'no'}}}),sh=p.sheets[0];
 assert.equal(sh.manual,true);
 const il=recs(sh).find(x=>x.symbol==='1234567');
 assert.equal(il.date,'2026-01-14');
 assert.equal(il.price,1250);
 const md=X.plan(empty(),wb,null,{mappings:{'תנועות':{...auto,dateOrder:'mdy'}}}).sheets[0];
 assert.match(md.rows.find(r=>r.excel.date==='15/01/2026').message,/תאריך לא מזוהה/);
});

test('an unrecognised sheet offers a proposal, and a manual mapping turns it into a log',()=>{
 const rows=[['a','b','c'],['2026-01-05','KAPA buy 5 @ 10','x'],['2026-01-06','note','y']];
 const p=X.plan(empty(),{sheets:[sheet('s',rows)]});
 assert.equal(p.sheets[0].kind,null);
 assert.ok(p.sheets[0].proposal);
 const rows2=[['when','what','paper','n','px'],['2026-01-05','buy','KAPA',5,10],['2026-01-06','sell','KAPA',5,12]];
 const auto=X.plan(empty(),{sheets:[sheet('s',rows2)]}).sheets[0];
 const m={...(auto.analysis||auto.proposal).mapping,roles:{date:0,side:1,symbol:2,qty:3,price:4}};
 const sh=X.plan(empty(),{sheets:[sheet('s',rows2)]},null,{mappings:{s:m}}).sheets[0];
 assert.equal(sh.kind,'broker');
 assert.equal(recs(sh).map(x=>x.type+':'+x.qty+'@'+x.price+'+'+x.fee).join(),'buy:5@10+7.5,sell:5@12+7.5');
 assert.match(sh.notes.join(' '),/ברירת המחדל/);
});

test('unknown header words: the text row above the first data row still names the columns',()=>{
 const a=B.analyze(sheet('s',[['Run on 06/30/2026'],['when','what','paper','n','px','ccy'],['01/05/2026','buy','KAPA',5,10,'USD'],['01/06/2026','sell','KAPA',5,12,'USD']]));
 assert.equal(a.mapping.headerRow,2);
 assert.equal(J(a.columns.map(c=>c.header)).join(),'when,what,paper,n,px,ccy');
 assert.equal(a.mapping.roles.currency,5);
});

test('a mapping saved from an earlier import is applied to a file with the same columns',()=>{
 const rows=[['when','what','paper','n','px'],['2026-01-05','buy','KAPA',5,10]];
 const a=B.analyze(sheet('s',rows));
 const saved={[a.signature]:{roles:{date:0,side:1,symbol:2,qty:3,price:4},dateOrder:'dmy',agorot:'auto'}};
 const sh=X.plan(empty(),{sheets:[sheet('other name',rows)]},null,{saved}).sheets[0];
 assert.equal(sh.kind,'broker');
 assert.match(sh.notes[0],/ייבוא קודם/);
});

test('rows the site cannot hold are explained, not guessed',()=>{
 const rows=[['Date','Type','Symbol','Quantity','Price','Currency'],['2026-01-05','Buy','SIGM',5,10,'EUR'],['2026-01-06','Stock split','SIGM',5,null,'USD'],['2026-01-07','Interest','',null,null,'USD'],['2026-01-08','Buy','',5,10,'USD'],['2026-01-09','Sell','TAUU',5,10,'USD']];
 const p=X.plan(empty(),{sheets:[sheet('s',rows)]}),sh=p.sheets[0];
 assert.deepEqual(J(sh.rows.map(r=>r.status)),['error','skip','skip','error','error']);
 assert.match(sh.rows[0].message,/EUR/);assert.match(sh.rows[1].message,/תאגידית/);assert.match(sh.rows[2].message,/ריבית/);
 assert.match(sh.rows[3].message,/סימול/);assert.match(sh.rows[4].message,/ללא אחזקה/);
});

test('dates: serials, ISO with time, yyyymmdd, month names, two-digit years',()=>{
 assert.equal(B.date(serial('2026-03-04'),'dmy'),'2026-03-04');
 assert.equal(B.date('2026-01-06, 10:31:02','dmy'),'2026-01-06');
 assert.equal(B.date(20260106,'dmy'),'2026-01-06');
 assert.equal(B.date('20260106;103102','dmy'),'2026-01-06');
 assert.equal(B.date('06-Jan-2026','mdy'),'2026-01-06');
 assert.equal(B.date('Jan 6, 2026','dmy'),'2026-01-06');
 assert.equal(B.date('06.01.26','dmy'),'2026-01-06');
 assert.equal(B.date('01/06/2026','mdy'),'2026-01-06');
 assert.equal(B.date('31/02/2026','dmy'),null);
});

test('numbers in broker formats',()=>{
 assert.equal(B.num('$1,234.50'),1234.5);assert.equal(B.num('(12.00)'),-12);assert.equal(B.num('123.45-'),-123.45);
 assert.equal(B.num('1.234,56'),1234.56);assert.equal(B.num('₪ 7'),7);assert.equal(B.num('12%'),null);assert.equal(B.num('2026-01-05'),null);
});

test('action words in Hebrew and English',()=>{
 const s=x=>B.sideOf(x);
 assert.deepEqual(J(['קניה','קנייה שקלית','מכירה חול מטח','BOT','SLD','Buy to cover','Sell short','הפקדה','משיכה','דיבידנד','Withholding tax on dividend','דמי משמרת','Electronic Fund Transfer'].map(s)),
  ['buy','buy','sell','buy','sell','buy','sell','deposit','withdrawal','dividend','tax','fee','cash']);
});

test('text files: Windows-1255 Hebrew CSV, an HTML table saved as .xls, Excel 2003 XML, old binary .xls refused',async()=>{
 // Windows-1255 keeps Hebrew letters in the same order as Unicode, from 0xE0.
 const csv='תאריך,פעולה,סימול,כמות,שער\r\n05/01/2026,קניה,IOTA,3,20\r\n';
 const bytes=Uint8Array.from([...csv].map(c=>{const u=c.charCodeAt(0);return u>=0x5d0&&u<=0x5ea?u-0x5d0+0xe0:u;}));
 const a=X.plan(empty(),await X.readFile('x.csv',bytes.buffer)).sheets[0];
 assert.equal(recs(a).map(x=>x.type+':'+x.symbol).join(),'buy:IOTA');
 const html='<html><body><table><tr><th>Date</th><th>Action</th><th>Symbol</th><th>Quantity</th><th>Price</th></tr><tr><td>2026-01-05</td><td>Buy</td><td>LAMB</td><td>2</td><td>7&nbsp;</td></tr></table></body></html>';
 const h=X.plan(empty(),await text('export.xls',html)).sheets[0];
 assert.equal(h.name,'export');assert.equal(recs(h).map(x=>x.symbol+':'+x.price).join(),'LAMB:7');
 const xml='<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Trades"><Table>'+
  '<Row><Cell><Data ss:Type="String">Date</Data></Cell><Cell><Data ss:Type="String">Side</Data></Cell><Cell><Data ss:Type="String">Ticker</Data></Cell><Cell><Data ss:Type="String">Qty</Data></Cell><Cell><Data ss:Type="String">Price</Data></Cell></Row>'+
  '<Row><Cell><Data ss:Type="DateTime">2026-01-05T00:00:00.000</Data></Cell><Cell><Data ss:Type="String">S</Data></Cell><Cell><Data ss:Type="String">MUUU</Data></Cell><Cell ss:Index="5"><Data ss:Type="Number">9</Data></Cell></Row></Table></Worksheet></Workbook>';
 const w=await text('x.xml',xml);
 assert.equal(w.sheets[0].name,'Trades');assert.equal(w.sheets[0].rows[1].cells[4].v,9);
 await assert.rejects(X.readFile('old.xls',Uint8Array.from([0xD0,0xCF,0x11,0xE0,0,0,0,0]).buffer),/xlsx או CSV/);
});

test('the site\'s own workbook layout still goes through the original reader',()=>{
 const own=sheet('הפקדות ומשיכות',[['תאריך','סוג פעולה','סכום פעולה'],[serial('2026-01-01'),'הפקדה',10000]]);
 assert.equal(X.plan(empty(),{sheets:[own]}).sheets[0].kind,'cashflows');
});
