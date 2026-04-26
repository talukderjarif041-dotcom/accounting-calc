import { useState, useEffect, useMemo } from "react";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";

// ─────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────
const ACCOUNT_TYPES = ["Asset","Liability","Equity","Revenue","Expense"];

const DEFAULT_ACCOUNTS = [
  { id:"a1", name:"Cash",                type:"Asset",     nb:"Debit"  },
  { id:"a2", name:"Accounts Receivable", type:"Asset",     nb:"Debit"  },
  { id:"a3", name:"Inventory",           type:"Asset",     nb:"Debit"  },
  { id:"a4", name:"Prepaid Expenses",    type:"Asset",     nb:"Debit"  },
  { id:"a5", name:"Equipment",           type:"Asset",     nb:"Debit"  },
  { id:"l1", name:"Accounts Payable",    type:"Liability", nb:"Credit" },
  { id:"l2", name:"Notes Payable",       type:"Liability", nb:"Credit" },
  { id:"l3", name:"Unearned Revenue",    type:"Liability", nb:"Credit" },
  { id:"l4", name:"Accrued Expenses",    type:"Liability", nb:"Credit" },
  { id:"e1", name:"Common Stock",        type:"Equity",    nb:"Credit" },
  { id:"e2", name:"Retained Earnings",   type:"Equity",    nb:"Credit" },
  { id:"e3", name:"Dividends",           type:"Equity",    nb:"Debit"  },
  { id:"r1", name:"Service Revenue",     type:"Revenue",   nb:"Credit" },
  { id:"r2", name:"Sales Revenue",       type:"Revenue",   nb:"Credit" },
  { id:"r3", name:"Interest Revenue",    type:"Revenue",   nb:"Credit" },
  { id:"x1", name:"Rent Expense",        type:"Expense",   nb:"Debit"  },
  { id:"x2", name:"Salaries Expense",    type:"Expense",   nb:"Debit"  },
  { id:"x3", name:"Utilities Expense",   type:"Expense",   nb:"Debit"  },
  { id:"x4", name:"Supplies Expense",    type:"Expense",   nb:"Debit"  },
  { id:"x5", name:"Depreciation Expense",type:"Expense",   nb:"Debit"  },
  { id:"x6", name:"Interest Expense",    type:"Expense",   nb:"Debit"  },
];

const SAMPLE_ENTRIES = [
  { id:"j1", date:"2026-01-05", description:"Initial investment by shareholders",
    lines:[{account:"Cash",debit:50000,credit:0},{account:"Common Stock",debit:0,credit:50000}] },
  { id:"j2", date:"2026-01-10", description:"Paid office rent for January",
    lines:[{account:"Rent Expense",debit:2000,credit:0},{account:"Cash",debit:0,credit:2000}] },
  { id:"j3", date:"2026-01-15", description:"Received payment for services rendered",
    lines:[{account:"Cash",debit:8500,credit:0},{account:"Service Revenue",debit:0,credit:8500}] },
  { id:"j4", date:"2026-02-01", description:"Paid employee salaries",
    lines:[{account:"Salaries Expense",debit:5000,credit:0},{account:"Cash",debit:0,credit:5000}] },
  { id:"j5", date:"2026-02-10", description:"Billed clients for consulting services",
    lines:[{account:"Accounts Receivable",debit:12000,credit:0},{account:"Service Revenue",debit:0,credit:12000}] },
  { id:"j6", date:"2026-02-20", description:"Purchased equipment on note payable",
    lines:[{account:"Equipment",debit:15000,credit:0},{account:"Notes Payable",debit:0,credit:15000}] },
  { id:"j7", date:"2026-03-05", description:"Collected outstanding receivables",
    lines:[{account:"Cash",debit:12000,credit:0},{account:"Accounts Receivable",debit:0,credit:12000}] },
  { id:"j8", date:"2026-03-15", description:"Paid monthly utilities",
    lines:[{account:"Utilities Expense",debit:800,credit:0},{account:"Cash",debit:0,credit:800}] },
  { id:"j9", date:"2026-03-25", description:"Sold services for cash",
    lines:[{account:"Cash",debit:6200,credit:0},{account:"Sales Revenue",debit:0,credit:6200}] },
];

// ─────────────────────────────────────────────
// FIXED FALLBACK PARSER  (all bugs resolved)
// Fix 1: decimal-aware regex, run once not twice
// Fix 2: specific conditions checked before general
// Fix 3: no stray text appended
// ─────────────────────────────────────────────
function fallbackParser(text) {
  const lower = text.toLowerCase();
  const matches = lower.match(/\d+\.?\d*/g);       // Fix 1: captures decimals
  const amount  = matches ? parseFloat(matches[0]) : 0;

  const has = (w) => lower.includes(w);

  // Fix 2: most specific first to avoid overlap
  if (has("unearned") || (has("advance") && !has("salary")))
    return { description: text, lines: [
      { account:"Cash",            debit:amount, credit:0 },
      { account:"Unearned Revenue",debit:0,      credit:amount }] };

  if (has("dividend"))
    return { description: text, lines: [
      { account:"Dividends",debit:amount, credit:0 },
      { account:"Cash",     debit:0,      credit:amount }] };

  if (has("rent"))
    return { description: text, lines: [
      { account:"Rent Expense",debit:amount, credit:0 },
      { account:"Cash",        debit:0,      credit:amount }] };

  if (has("salari") || has("wage") || has("payroll"))
    return { description: text, lines: [
      { account:"Salaries Expense",debit:amount, credit:0 },
      { account:"Cash",            debit:0,      credit:amount }] };

  if (has("util") || has("electric") || has("water") || has("gas bill"))
    return { description: text, lines: [
      { account:"Utilities Expense",debit:amount, credit:0 },
      { account:"Cash",             debit:0,      credit:amount }] };

  if (has("supplies"))
    return { description: text, lines: [
      { account:"Supplies Expense",debit:amount, credit:0 },
      { account:"Cash",            debit:0,      credit:amount }] };

  if (has("depreciat"))
    return { description: text, lines: [
      { account:"Depreciation Expense",debit:amount, credit:0 },
      { account:"Accumulated Depreciation",debit:0,  credit:amount }] };

  if (has("equipment") || has("furniture") || has("machinery") || has("vehicle")) {
    const onNote = has("credit") || has("payable") || has("note") || has("loan");
    return { description: text, lines: [
      { account:"Equipment",                       debit:amount, credit:0 },
      { account: onNote ? "Notes Payable" : "Cash",debit:0,      credit:amount }] };
  }

  if (has("stock") || has("invest") || has("capital") || has("contribut"))
    return { description: text, lines: [
      { account:"Cash",        debit:amount, credit:0 },
      { account:"Common Stock",debit:0,      credit:amount }] };

  if (has("billed") || has("on account") || has("owed to us"))
    return { description: text, lines: [
      { account:"Accounts Receivable",debit:amount, credit:0 },
      { account:"Service Revenue",    debit:0,      credit:amount }] };

  if (has("collect") || has("received from client") || has("paid by client"))
    return { description: text, lines: [
      { account:"Cash",                debit:amount, credit:0 },
      { account:"Accounts Receivable", debit:0,      credit:amount }] };

  if (has("received") || has("service") || has("revenue") || has("income") || has("earned"))
    return { description: text, lines: [
      { account:"Cash",           debit:amount, credit:0 },
      { account:"Service Revenue",debit:0,      credit:amount }] };

  // Generic fallback
  return { description: text, lines: [
    { account:"Cash",   debit:amount, credit:0 },
    { account:"Revenue",debit:0,      credit:amount }] };
}

// ─────────────────────────────────────────────
// AI PARSER  (calls Anthropic API)
// ─────────────────────────────────────────────
async function parseWithAI(text, accounts) {
  const names = accounts.map(a => a.name).join(", ");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({
      model:"claude-sonnet-4-20250514",
      max_tokens:1000,
      system:`You are an expert CPA. Parse transaction descriptions into double-entry journal entries.
Available accounts: ${names}
Return ONLY valid JSON, no markdown fences, no explanation:
{"description":"clear professional description","lines":[{"account":"Account Name","debit":0,"credit":0}]}
Rules: entries must balance (debits = credits). Use only listed account names. Amounts are numbers.`,
      messages:[{role:"user",content:`Parse: "${text}"`}]
    })
  });
  const data = await res.json();
  const raw  = data.content?.[0]?.text || "";
  try { return JSON.parse(raw.replace(/```json|```/g,"").trim()); }
  catch { return null; }
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
const usd = (n) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n||0);

function accountBalance(acc, entries) {
  let bal = 0;
  entries.forEach(e => e.lines.forEach(l => {
    if (l.account !== acc.name) return;
    bal += acc.nb === "Debit"
      ? (l.debit||0) - (l.credit||0)
      : (l.credit||0) - (l.debit||0);
  }));
  return bal;
}

function uid() { return "u" + Date.now() + Math.random().toString(36).slice(2,6); }

// ─────────────────────────────────────────────
// GLOBAL CSS
// ─────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=DM+Mono:wght@300;400;500&family=Outfit:wght@300;400;500;600;700&display=swap');
*{box-sizing:border-box;margin:0;padding:0;}
::-webkit-scrollbar{width:4px;}
::-webkit-scrollbar-track{background:#090d17;}
::-webkit-scrollbar-thumb{background:#c9a84c33;border-radius:4px;}
input,textarea,select{outline:none;font-family:'Outfit',sans-serif;}
table{border-collapse:collapse;width:100%;}
.nav-item{cursor:pointer;transition:all .2s;}
.nav-item:hover{background:rgba(201,168,76,.09)!important;}
.nav-item.active{background:rgba(201,168,76,.14)!important;border-left:2px solid #c9a84c!important;}
.btn{cursor:pointer;transition:all .18s;}
.btn:hover{filter:brightness(1.15);transform:translateY(-1px);}
.btn:active{transform:translateY(0);}
.card{transition:transform .22s;}
.card:hover{transform:translateY(-2px);}
@keyframes fadeUp{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:translateY(0);}}
.fade{animation:fadeUp .32s ease forwards;}
@keyframes shimmer{0%{background-position:-200% center;}100%{background-position:200% center;}}
.gold{background:linear-gradient(90deg,#c9a84c,#f0d080,#c9a84c);background-size:200%;-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;animation:shimmer 3s linear infinite;}
@keyframes spin{to{transform:rotate(360deg)}}
.spin{animation:spin .8s linear infinite;display:inline-block;}
.toast{animation:fadeUp .3s ease,fadeOut .3s ease 2.7s forwards;}
@keyframes fadeOut{to{opacity:0;transform:translateY(-8px);}}
`;

// ─────────────────────────────────────────────
// SHARED STYLE TOKENS
// ─────────────────────────────────────────────
const S = {
  card: {
    background:"linear-gradient(135deg,#111827 0%,#0d1525 100%)",
    border:"1px solid rgba(201,168,76,.13)",
    borderRadius:14
  },
  input: {
    background:"#0a0f1e",border:"1px solid rgba(201,168,76,.22)",borderRadius:8,
    color:"#e8eaf0",padding:"9px 13px",fontSize:12,width:"100%"
  },
  label: {
    fontSize:10,color:"#4a5270",letterSpacing:"1px",
    textTransform:"uppercase",display:"block",marginBottom:7
  },
  btnGold: {
    padding:"11px 22px",borderRadius:10,border:"none",cursor:"pointer",
    background:"linear-gradient(135deg,#c9a84c,#8a6a20)",
    color:"#000",fontSize:12,fontWeight:600,letterSpacing:".4px"
  },
  mono: { fontFamily:"'DM Mono',monospace" },
  serif: { fontFamily:"'Playfair Display',serif" },
  sectionHead: {
    fontFamily:"'Playfair Display',serif",fontSize:26,fontWeight:600,marginBottom:4
  },
  th: {
    padding:"10px 18px",fontSize:10,color:"#4a5270",
    textTransform:"uppercase",letterSpacing:"1px",fontWeight:500
  },
  td: { padding:"11px 18px",fontSize:12 },
};

// ─────────────────────────────────────────────
// TYPE PALETTE
// ─────────────────────────────────────────────
const TYPE_COLOR = {
  Asset:"#4ade80",Liability:"#f87171",
  Equity:"#a78bfa",Revenue:"#c9a84c",Expense:"#60a5fa"
};

// ─────────────────────────────────────────────
// ROOT APP
// ─────────────────────────────────────────────
export default function App() {
  const [mod, setMod]           = useState("dashboard");
  const [accounts, setAccounts] = useState(DEFAULT_ACCOUNTS);
  const [entries, setEntries]   = useState(SAMPLE_ENTRIES);
  const [collapsed, setCol]     = useState(false);
  const [toast, setToast]       = useState("");

  const showToast = (msg) => { setToast(msg); setTimeout(()=>setToast(""),3100); };

  const nav = [
    {id:"dashboard",icon:"⬡",label:"Dashboard"},
    {id:"journal",  icon:"✦",label:"Journal Entry"},
    {id:"accounts", icon:"◈",label:"Chart of Accounts"},
    {id:"ledger",   icon:"▦",label:"General Ledger"},
    {id:"trial",    icon:"⊞",label:"Trial Balance"},
    {id:"income",   icon:"◉",label:"Income Statement"},
    {id:"balance",  icon:"◑",label:"Balance Sheet"},
  ];

  const pages = {
    dashboard: <Dashboard entries={entries} accounts={accounts} />,
    journal:   <JournalEntry entries={entries} setEntries={setEntries} accounts={accounts} showToast={showToast} />,
    accounts:  <ChartOfAccounts accounts={accounts} setAccounts={setAccounts} entries={entries} />,
    ledger:    <GeneralLedger entries={entries} accounts={accounts} />,
    trial:     <TrialBalance entries={entries} accounts={accounts} />,
    income:    <IncomeStatement entries={entries} accounts={accounts} />,
    balance:   <BalanceSheet entries={entries} accounts={accounts} />,
  };

  return (
    <div style={{display:"flex",height:"100vh",fontFamily:"'Outfit',sans-serif",
      background:"#080c14",color:"#e8eaf0",overflow:"hidden"}}>
      <style>{CSS}</style>

      {/* SIDEBAR */}
      <aside style={{
        width:collapsed?62:222,minWidth:collapsed?62:222,
        background:"linear-gradient(180deg,#0c1120 0%,#080d18 100%)",
        borderRight:"1px solid rgba(201,168,76,.13)",
        display:"flex",flexDirection:"column",
        transition:"width .28s ease,min-width .28s ease",overflow:"hidden"
      }}>
        {/* Logo */}
        <div style={{padding:"18px 14px",borderBottom:"1px solid rgba(201,168,76,.1)",
          display:"flex",alignItems:"center",gap:10}}>
          <div style={{width:34,height:34,borderRadius:9,flexShrink:0,
            background:"linear-gradient(135deg,#c9a84c,#7a5a18)",
            display:"flex",alignItems:"center",justifyContent:"center",fontSize:17}}>⚖</div>
          {!collapsed && (
            <div>
              <div style={{...S.serif,fontSize:14,fontWeight:700,color:"#c9a84c",letterSpacing:".6px"}}>APEX</div>
              <div style={{fontSize:9,color:"#3a4260",letterSpacing:"1.6px",textTransform:"uppercase"}}>Financial Suite</div>
            </div>
          )}
        </div>

        {/* Company chip */}
        {!collapsed && (
          <div style={{padding:"11px 16px",borderBottom:"1px solid rgba(201,168,76,.07)",
            background:"rgba(201,168,76,.03)"}}>
            <div style={{fontSize:9,color:"#3a4260",letterSpacing:"1px",textTransform:"uppercase",marginBottom:3}}>Company</div>
            <div style={{fontSize:11,color:"#8090b0",fontWeight:500}}>Apex Financial Co.</div>
            <div style={{fontSize:10,color:"#3a4260",marginTop:2}}>Jan – Mar 2026</div>
          </div>
        )}

        {/* Nav */}
        <nav style={{flex:1,padding:"10px 7px",overflowY:"auto"}}>
          {nav.map(n=>(
            <div key={n.id}
              className={`nav-item${mod===n.id?" active":""}`}
              onClick={()=>setMod(n.id)}
              style={{display:"flex",alignItems:"center",gap:10,
                padding:"9px 11px",borderRadius:8,marginBottom:2,
                borderLeft:"2px solid transparent",
                color:mod===n.id?"#c9a84c":"#4a5270"}}>
              <span style={{fontSize:13,width:16,textAlign:"center",flexShrink:0}}>{n.icon}</span>
              {!collapsed && <span style={{fontSize:11.5,fontWeight:500,whiteSpace:"nowrap"}}>{n.label}</span>}
            </div>
          ))}
        </nav>

        {/* Collapse toggle */}
        <div style={{padding:"10px 7px",borderTop:"1px solid rgba(201,168,76,.07)"}}>
          <div onClick={()=>setCol(!collapsed)}
            style={{display:"flex",alignItems:"center",justifyContent:"center",
              padding:8,borderRadius:8,cursor:"pointer",color:"#2a3250",fontSize:11}}>
            {collapsed?"▶":"◀"}
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <main style={{flex:1,overflow:"auto",position:"relative"}}>
        {toast && (
          <div className="toast" style={{position:"fixed",top:20,right:24,zIndex:100,
            background:"rgba(74,222,128,.1)",border:"1px solid rgba(74,222,128,.3)",
            borderRadius:10,padding:"11px 18px",fontSize:12,color:"#4ade80"}}>
            ✓ {toast}
          </div>
        )}
        <div key={mod} className="fade" style={{minHeight:"100%",padding:"24px 28px"}}>
          {pages[mod]}
        </div>
      </main>
    </div>
  );
}

// ─────────────────────────────────────────────
// PAGE HEADER
// ─────────────────────────────────────────────
function PageHeader({title,gold,sub,right}){
  return (
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",marginBottom:28}}>
      <div>
        <h1 style={{...S.sectionHead}}>
          {title} <span className="gold">{gold}</span>
        </h1>
        {sub && <p style={{fontSize:12,color:"#4a5270",marginTop:4}}>{sub}</p>}
      </div>
      {right}
    </div>
  );
}

// ─────────────────────────────────────────────
// DASHBOARD
// ─────────────────────────────────────────────
function Dashboard({entries,accounts}){
  const totals = useMemo(()=>{
    let rev=0,exp=0,assets=0,cash=0;
    accounts.forEach(a=>{
      const b=accountBalance(a,entries);
      if(a.type==="Revenue")rev+=b;
      if(a.type==="Expense")exp+=b;
      if(a.type==="Asset")assets+=b;
      if(a.name==="Cash")cash+=b;
    });
    return{rev,exp,net:rev-exp,assets,cash};
  },[accounts,entries]);

  const monthly = useMemo(()=>{
    const m={};
    entries.forEach(e=>{
      const k=e.date.slice(0,7);
      if(!m[k])m[k]={month:k,rev:0,exp:0};
      e.lines.forEach(l=>{
        const a=accounts.find(a=>a.name===l.account);
        if(a?.type==="Revenue")m[k].rev+=l.credit||0;
        if(a?.type==="Expense")m[k].exp+=l.debit||0;
      });
    });
    return Object.values(m).sort((a,b)=>a.month.localeCompare(b.month)).map(x=>({
      ...x,
      label:new Date(x.month+"-01").toLocaleString("default",{month:"short"})
    }));
  },[entries,accounts]);

  const kpis=[
    {label:"Total Revenue",v:usd(totals.rev),   up:true, icon:"◈",c:"#4ade80"},
    {label:"Total Expenses",v:usd(totals.exp),   up:false,icon:"◉",c:"#f87171"},
    {label:"Net Income",    v:usd(totals.net),   up:totals.net>=0,icon:"⬡",c:totals.net>=0?"#4ade80":"#f87171"},
    {label:"Total Assets",  v:usd(totals.assets),up:true, icon:"▦",c:"#c9a84c"},
  ];

  const PIE_DATA=[
    {name:"Revenue",value:totals.rev,color:"#c9a84c"},
    {name:"Expenses",value:totals.exp,color:"#334155"},
    {name:"Net",value:Math.max(totals.net,0),color:"#4ade80"},
  ].filter(d=>d.value>0);

  return(
    <div>
      <PageHeader title="Financial" gold="Dashboard" sub="Apex Financial Co. · Jan – Mar 2026"/>

      {/* KPI row */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:22}}>
        {kpis.map((k,i)=>(
          <div key={i} className="card" style={{...S.card,padding:"18px 20px"}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:10}}>
              <span style={{fontSize:9,color:"#4a5270",letterSpacing:"1px",textTransform:"uppercase"}}>{k.label}</span>
              <span style={{color:"#c9a84c22",fontSize:18}}>{k.icon}</span>
            </div>
            <div style={{...S.mono,fontSize:18,fontWeight:500,marginBottom:7}}>{k.v}</div>
            <div style={{fontSize:10,color:k.c}}>{k.up?"▲":"▼"} vs prior period</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div style={{display:"grid",gridTemplateColumns:"1.7fr 1fr 1fr",gap:14,marginBottom:22}}>
        {/* Bar */}
        <div style={{...S.card,padding:"20px 22px"}}>
          <div style={{...S.serif,fontSize:14,color:"#b0b8d0",marginBottom:14}}>Revenue vs Expenses</div>
          <ResponsiveContainer width="100%" height={170}>
            <BarChart data={monthly} barSize={13}>
              <XAxis dataKey="label" tick={{fill:"#4a5270",fontSize:10}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fill:"#4a5270",fontSize:9,...S.mono}} axisLine={false} tickLine={false}
                tickFormatter={v=>`$${(v/1000).toFixed(0)}k`}/>
              <Tooltip contentStyle={{background:"#1a2035",border:"1px solid #c9a84c44",borderRadius:8,fontSize:11}}
                formatter={v=>usd(v)}/>
              <Bar dataKey="rev" fill="#c9a84c" radius={[4,4,0,0]}/>
              <Bar dataKey="exp" fill="#2a3550" radius={[4,4,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
          <div style={{display:"flex",gap:14,marginTop:6}}>
            {[["#c9a84c","Revenue"],["#2a3550","Expenses"]].map(([c,l])=>(
              <div key={l} style={{display:"flex",alignItems:"center",gap:5,fontSize:10,color:"#4a5270"}}>
                <div style={{width:8,height:8,borderRadius:2,background:c}}/>{l}
              </div>
            ))}
          </div>
        </div>

        {/* Line */}
        <div style={{...S.card,padding:"20px 22px"}}>
          <div style={{...S.serif,fontSize:14,color:"#b0b8d0",marginBottom:14}}>Net Income Trend</div>
          <ResponsiveContainer width="100%" height={170}>
            <LineChart data={monthly.map(m=>({...m,net:m.rev-m.exp}))}>
              <XAxis dataKey="label" tick={{fill:"#4a5270",fontSize:10}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fill:"#4a5270",fontSize:9}} axisLine={false} tickLine={false}
                tickFormatter={v=>`$${(v/1000).toFixed(0)}k`}/>
              <Tooltip contentStyle={{background:"#1a2035",border:"1px solid #c9a84c44",borderRadius:8,fontSize:11}}
                formatter={v=>usd(v)}/>
              <Line type="monotone" dataKey="net" stroke="#c9a84c" strokeWidth={2.5}
                dot={{fill:"#c9a84c",r:4,strokeWidth:0}}/>
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Pie */}
        <div style={{...S.card,padding:"20px 22px",display:"flex",flexDirection:"column",alignItems:"center"}}>
          <div style={{...S.serif,fontSize:14,color:"#b0b8d0",marginBottom:14,alignSelf:"flex-start"}}>Composition</div>
          <PieChart width={130} height={130}>
            <Pie data={PIE_DATA} cx={60} cy={60} innerRadius={38} outerRadius={58} dataKey="value" paddingAngle={3}>
              {PIE_DATA.map((d,i)=><Cell key={i} fill={d.color}/>)}
            </Pie>
          </PieChart>
          {PIE_DATA.map((d,i)=>(
            <div key={i} style={{display:"flex",justifyContent:"space-between",width:"100%",
              padding:"4px 0",fontSize:10,color:"#5a6480"}}>
              <span style={{display:"flex",alignItems:"center",gap:6}}>
                <span style={{width:7,height:7,borderRadius:2,background:d.color,display:"inline-block"}}/>
                {d.name}
              </span>
              <span style={{...S.mono}}>{usd(d.value)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent entries */}
      <div style={{...S.card,padding:"20px 24px"}}>
        <div style={{...S.serif,fontSize:14,color:"#b0b8d0",marginBottom:14}}>Recent Journal Entries</div>
        <table>
          <thead>
            <tr style={{borderBottom:"1px solid rgba(201,168,76,.1)"}}>
              {["Date","Description","Accounts","Debit","Credit"].map(h=>(
                <th key={h} style={S.th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...entries].reverse().slice(0,6).map(e=>{
              const dr=e.lines.reduce((s,l)=>s+(l.debit||0),0);
              const cr=e.lines.reduce((s,l)=>s+(l.credit||0),0);
              const accNames=e.lines.map(l=>l.account).join(" / ");
              return(
                <tr key={e.id} style={{borderBottom:"1px solid rgba(255,255,255,.03)"}}>
                  <td style={{...S.td,...S.mono,color:"#4a5270",fontSize:11}}>{e.date}</td>
                  <td style={{...S.td,color:"#9098b0"}}>{e.description}</td>
                  <td style={{...S.td,color:"#4a5270",fontSize:11}}>{accNames}</td>
                  <td style={{...S.td,...S.mono,color:"#4ade80"}}>{usd(dr)}</td>
                  <td style={{...S.td,...S.mono,color:"#c9a84c"}}>{usd(cr)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// JOURNAL ENTRY
// ─────────────────────────────────────────────
function JournalEntry({entries,setEntries,accounts,showToast}){
  const [mode,setMode]=useState("ai");
  const [text,setText]=useState("");
  const [date,setDate]=useState(new Date().toISOString().slice(0,10));
  const [parsed,setParsed]=useState(null);
  const [loading,setLoading]=useState(false);
  const [err,setErr]=useState("");
  const [manLines,setML]=useState([{acc:"",dr:"",cr:""},{acc:"",dr:"",cr:""}]);
  const [manDesc,setMD]=useState("");

  async function handleParse(){
    if(!text.trim())return;
    setLoading(true);setErr("");setParsed(null);
    try{const r=await parseWithAI(text,accounts);setParsed(r||fallbackParser(text));}
    catch{setParsed(fallbackParser(text));}
    setLoading(false);
  }

  function post(entry){
    setEntries(p=>[...p,{id:uid(),date,...entry}]);
    setParsed(null);setText("");
    showToast("Journal entry posted to ledger ✓");
  }

  function postManual(){
    const lines=manLines.filter(l=>l.acc&&(parseFloat(l.dr)>0||parseFloat(l.cr)>0))
      .map(l=>({account:l.acc,debit:parseFloat(l.dr)||0,credit:parseFloat(l.cr)||0}));
    const td=lines.reduce((s,l)=>s+l.debit,0);
    const tc=lines.reduce((s,l)=>s+l.credit,0);
    if(Math.abs(td-tc)>0.01){setErr(`Entry unbalanced by ${usd(Math.abs(td-tc))}`);return;}
    setErr("");
    post({description:manDesc||"Manual journal entry",lines});
    setML([{acc:"",dr:"",cr:""},{acc:"",dr:"",cr:""}]);setMD("");
  }

  function updateLine(i,field,val){
    setML(p=>p.map((l,j)=>j===i?{...l,[field]:val}:l));
  }

  const inp={...S.input};
  const balCheck=(p)=>{
    if(!p)return null;
    const td=p.lines.reduce((s,l)=>s+(l.debit||0),0);
    const tc=p.lines.reduce((s,l)=>s+(l.credit||0),0);
    const ok=Math.abs(td-tc)<0.01;
    return{ok,td,tc};
  };
  const bc=balCheck(parsed);

  return(
    <div>
      <PageHeader title="Journal" gold="Entry" sub="Double-entry transaction recording with AI assistance"/>

      {/* Mode toggle */}
      <div style={{display:"flex",gap:8,marginBottom:20}}>
        {[["ai","✦ AI-Powered"],["manual","⊞ Manual Entry"]].map(([m,l])=>(
          <button key={m} className="btn" onClick={()=>setMode(m)} style={{
            padding:"8px 20px",borderRadius:8,border:"none",fontSize:12,fontWeight:500,
            background:mode===m?"linear-gradient(135deg,#c9a84c,#8a6a20)":"#111827",
            color:mode===m?"#000":"#4a5270"
          }}>{l}</button>
        ))}
      </div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:18}}>
        {/* INPUT PANEL */}
        <div style={{...S.card,padding:"22px"}}>
          <div style={{marginBottom:14}}>
            <label style={S.label}>Transaction Date</label>
            <input type="date" value={date} onChange={e=>setDate(e.target.value)}
              style={{...inp,width:"auto"}}/>
          </div>

          {mode==="ai"?(
            <>
              <label style={S.label}>Describe the Transaction</label>
              <textarea value={text} onChange={e=>setText(e.target.value)}
                placeholder="e.g. Paid three months of office rent at $2,500 per month by cash..."
                style={{...inp,height:96,resize:"vertical",lineHeight:1.65}}/>
              <p style={{fontSize:10,color:"#2a3560",marginTop:5,marginBottom:16,lineHeight:1.6}}>
                Claude AI will parse your natural language and generate the appropriate double-entry.
              </p>
              <button className="btn" onClick={handleParse} disabled={loading}
                style={{...S.btnGold,width:"100%",opacity:loading?.7:1}}>
                {loading?<><span className="spin">⟳</span> Parsing with AI...</>:"✦ Parse with AI"}
              </button>
            </>
          ):(
            <>
              <label style={S.label}>Description</label>
              <input value={manDesc} onChange={e=>setMD(e.target.value)}
                placeholder="Transaction description" style={{...inp,marginBottom:14}}/>
              <label style={S.label}>Journal Lines</label>
              {manLines.map((l,i)=>(
                <div key={i} style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr auto",gap:6,marginBottom:7}}>
                  <select value={l.acc} onChange={e=>updateLine(i,"acc",e.target.value)}
                    style={{...inp,padding:"8px 10px"}}>
                    <option value="">Account…</option>
                    {accounts.map(a=><option key={a.id} value={a.name}>{a.name}</option>)}
                  </select>
                  <input placeholder="Debit" type="number" min="0" value={l.dr}
                    onChange={e=>updateLine(i,"dr",e.target.value)}
                    style={{...inp,padding:"8px 10px"}}/>
                  <input placeholder="Credit" type="number" min="0" value={l.cr}
                    onChange={e=>updateLine(i,"cr",e.target.value)}
                    style={{...inp,padding:"8px 10px"}}/>
                  {manLines.length>2&&(
                    <button onClick={()=>setML(p=>p.filter((_,j)=>j!==i))}
                      style={{background:"none",border:"none",color:"#f87171",cursor:"pointer",fontSize:16}}>×</button>
                  )}
                </div>
              ))}
              <button onClick={()=>setML(p=>[...p,{acc:"",dr:"",cr:""}])}
                style={{background:"none",border:"1px dashed rgba(201,168,76,.3)",borderRadius:8,
                  color:"#c9a84c",fontSize:11,padding:"5px 12px",cursor:"pointer",marginTop:2,marginBottom:14}}>
                + Add Line
              </button>
              {err&&<p style={{color:"#f87171",fontSize:11,marginBottom:8}}>⚠ {err}</p>}
              <button className="btn" onClick={postManual} style={{...S.btnGold,width:"100%"}}>Post Entry</button>
            </>
          )}
        </div>

        {/* PREVIEW PANEL */}
        <div style={{...S.card,padding:"22px"}}>
          <div style={{...S.serif,fontSize:15,color:"#b0b8d0",marginBottom:16}}>Entry Preview</div>
          {!parsed?(
            <div style={{textAlign:"center",color:"#2a3560",padding:"50px 20px"}}>
              <div style={{fontSize:36,marginBottom:10,color:"#1a2540"}}>✦</div>
              <p style={{fontSize:12}}>Your parsed journal entry will appear here</p>
            </div>
          ):(
            <>
              <p style={{fontSize:12,color:"#8090a8",marginBottom:16,lineHeight:1.65,
                borderLeft:"2px solid rgba(201,168,76,.3)",paddingLeft:12}}>
                {parsed.description}
              </p>
              <table style={{marginBottom:16}}>
                <thead>
                  <tr style={{borderBottom:"1px solid rgba(201,168,76,.1)"}}>
                    <th style={{...S.th,paddingLeft:0}}>Account</th>
                    <th style={{...S.th,textAlign:"right"}}>Debit</th>
                    <th style={{...S.th,textAlign:"right"}}>Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.lines.map((l,i)=>(
                    <tr key={i} style={{borderBottom:"1px solid rgba(255,255,255,.03)"}}>
                      <td style={{...S.td,color:"#9098b0",paddingLeft:l.credit>0?20:0}}>{l.account}</td>
                      <td style={{...S.td,...S.mono,color:"#4ade80",textAlign:"right",fontSize:12}}>
                        {l.debit>0?usd(l.debit):""}
                      </td>
                      <td style={{...S.td,...S.mono,color:"#c9a84c",textAlign:"right",fontSize:12}}>
                        {l.credit>0?usd(l.credit):""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {bc&&(
                <div style={{
                  marginBottom:14,padding:"8px 12px",borderRadius:8,fontSize:11,
                  background:`rgba(${bc.ok?"74,222,128":"248,113,113"},.08)`,
                  border:`1px solid rgba(${bc.ok?"74,222,128":"248,113,113"},.2)`,
                  color:bc.ok?"#4ade80":"#f87171"
                }}>
                  {bc.ok?"✓ Entry is balanced — debits equal credits"
                    :`⚠ Unbalanced by ${usd(Math.abs(bc.td-bc.tc))}`}
                </div>
              )}
              {bc?.ok&&(
                <button className="btn" onClick={()=>post(parsed)} style={{...S.btnGold,width:"100%"}}>
                  ✓ Post to Ledger
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* ENTRY HISTORY */}
      <div style={{...S.card,padding:"22px",marginTop:18}}>
        <div style={{...S.serif,fontSize:14,color:"#b0b8d0",marginBottom:16}}>
          All Journal Entries <span style={{...S.mono,fontSize:12,color:"#3a4260"}}>({entries.length})</span>
        </div>
        {[...entries].reverse().map(e=>(
          <div key={e.id} style={{marginBottom:10,padding:"12px 14px",background:"#0a0f1e",
            borderRadius:10,border:"1px solid rgba(255,255,255,.04)"}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
              <span style={{fontSize:12,color:"#8090a8",fontWeight:500}}>{e.description}</span>
              <span style={{...S.mono,fontSize:10,color:"#3a4260"}}>{e.date}</span>
            </div>
            <div style={{display:"flex",flexWrap:"wrap",gap:12}}>
              {e.lines.map((l,i)=>(
                <span key={i} style={{fontSize:10,color:"#4a5270"}}>
                  <span style={{color:"#5a6490"}}>{l.account}</span>
                  {l.debit>0&&<span style={{color:"#4ade80",marginLeft:5,...S.mono}}>Dr {usd(l.debit)}</span>}
                  {l.credit>0&&<span style={{color:"#c9a84c",marginLeft:5,...S.mono}}>Cr {usd(l.credit)}</span>}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// CHART OF ACCOUNTS
// ─────────────────────────────────────────────
function ChartOfAccounts({accounts,setAccounts,entries}){
  const [showAdd,setSA]=useState(false);
  const [na,setNA]=useState({name:"",type:"Asset",nb:"Debit"});

  const grouped=useMemo(()=>{
    const g={};
    ACCOUNT_TYPES.forEach(t=>{g[t]=[];});
    accounts.forEach(a=>{g[a.type]?.push(a);});
    return g;
  },[accounts]);

  function add(){
    if(!na.name.trim())return;
    setAccounts(p=>[...p,{id:uid(),...na}]);
    setNA({name:"",type:"Asset",nb:"Debit"});
    setSA(false);
  }

  return(
    <div>
      <PageHeader title="Chart of" gold="Accounts"
        sub={`${accounts.length} accounts configured`}
        right={
          <button className="btn" onClick={()=>setSA(!showAdd)} style={S.btnGold}>
            + New Account
          </button>
        }/>

      {showAdd&&(
        <div style={{...S.card,padding:"18px",marginBottom:18,
          display:"flex",gap:12,alignItems:"flex-end",flexWrap:"wrap"}}>
          <div style={{flex:2,minWidth:160}}>
            <label style={S.label}>Account Name</label>
            <input value={na.name} onChange={e=>setNA(p=>({...p,name:e.target.value}))}
              placeholder="e.g. Prepaid Insurance" style={S.input}/>
          </div>
          <div>
            <label style={S.label}>Type</label>
            <select value={na.type} onChange={e=>{
              const t=e.target.value;
              setNA(p=>({...p,type:t,nb:["Asset","Expense"].includes(t)?"Debit":"Credit"}));
            }} style={{...S.input,width:"auto"}}>
              {ACCOUNT_TYPES.map(t=><option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Normal Balance</label>
            <select value={na.nb} onChange={e=>setNA(p=>({...p,nb:e.target.value}))}
              style={{...S.input,width:"auto"}}>
              <option>Debit</option><option>Credit</option>
            </select>
          </div>
          <button className="btn" onClick={add} style={{...S.btnGold,padding:"9px 20px"}}>Add</button>
        </div>
      )}

      {ACCOUNT_TYPES.map(type=>{
        const accs=grouped[type]||[];
        if(!accs.length)return null;
        const total=accs.reduce((s,a)=>s+Math.max(accountBalance(a,entries),0),0);
        return(
          <div key={type} style={{...S.card,marginBottom:16,overflow:"hidden"}}>
            <div style={{
              padding:"12px 20px",borderBottom:"1px solid rgba(255,255,255,.04)",
              display:"flex",alignItems:"center",justifyContent:"space-between"
            }}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <div style={{width:9,height:9,borderRadius:2,background:TYPE_COLOR[type]}}/>
                <span style={{...S.serif,fontSize:13,color:TYPE_COLOR[type]}}>{type}s</span>
                <span style={{fontSize:10,color:"#2a3260"}}>({accs.length})</span>
              </div>
              <span style={{...S.mono,fontSize:12,color:TYPE_COLOR[type]}}>{usd(total)}</span>
            </div>
            <table>
              <thead>
                <tr style={{background:"rgba(0,0,0,.18)"}}>
                  {["Account Name","Normal Balance","Current Balance","Actions"].map(h=>(
                    <th key={h} style={S.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {accs.map(acc=>{
                  const bal=accountBalance(acc,entries);
                  return(
                    <tr key={acc.id} style={{borderBottom:"1px solid rgba(255,255,255,.03)"}}>
                      <td style={{...S.td,color:"#b8c0d8"}}>{acc.name}</td>
                      <td style={{...S.td}}>
                        <span style={{fontSize:10,padding:"3px 9px",borderRadius:5,
                          background:`${TYPE_COLOR[acc.type]}18`,color:TYPE_COLOR[acc.type]}}>
                          {acc.nb}
                        </span>
                      </td>
                      <td style={{...S.td,...S.mono,color:bal>=0?"#4ade80":"#f87171",fontSize:12}}>
                        {usd(bal)}
                      </td>
                      <td style={{...S.td}}>
                        <button onClick={()=>setAccounts(p=>p.filter(a=>a.id!==acc.id))}
                          style={{background:"none",border:"none",color:"#3a4260",cursor:"pointer",
                            fontSize:12,padding:"2px 6px",borderRadius:5,
                            ":hover":{color:"#f87171"}}}>
                          remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────
// GENERAL LEDGER
// ─────────────────────────────────────────────
function GeneralLedger({entries,accounts}){
  const [sel,setSel]=useState(accounts[0]?.name||"");
  const acc=accounts.find(a=>a.name===sel);

  const{rows,totalDr,totalCr,endBal}=useMemo(()=>{
    const rel=entries.filter(e=>e.lines.some(l=>l.account===sel))
      .sort((a,b)=>a.date.localeCompare(b.date));
    let bal=0,tDr=0,tCr=0;
    const rows=[];
    rel.forEach(e=>{
      e.lines.filter(l=>l.account===sel).forEach(l=>{
        const dr=l.debit||0,cr=l.credit||0;
        tDr+=dr;tCr+=cr;
        bal+=acc?.nb==="Debit"?dr-cr:cr-dr;
        rows.push({date:e.date,desc:e.description,dr,cr,bal});
      });
    });
    return{rows,totalDr:tDr,totalCr:tCr,endBal:bal};
  },[sel,entries,acc]);

  return(
    <div>
      <PageHeader title="General" gold="Ledger"
        sub="Running account balances with transaction history"
        right={
          <select value={sel} onChange={e=>setSel(e.target.value)}
            style={{...S.input,width:"auto",minWidth:200}}>
            {ACCOUNT_TYPES.map(t=>(
              <optgroup key={t} label={t}>
                {accounts.filter(a=>a.type===t).map(a=>(
                  <option key={a.id} value={a.name}>{a.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        }/>

      {/* Summary cards */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:20}}>
        {[
          {l:"Total Debits",v:usd(totalDr),c:"#4ade80"},
          {l:"Total Credits",v:usd(totalCr),c:"#c9a84c"},
          {l:"Net Balance",v:usd(endBal),c:endBal>=0?"#4ade80":"#f87171"},
        ].map((k,i)=>(
          <div key={i} style={{...S.card,padding:"16px 20px"}}>
            <div style={{fontSize:9,color:"#4a5270",textTransform:"uppercase",letterSpacing:"1px",marginBottom:8}}>{k.l}</div>
            <div style={{...S.mono,fontSize:19,color:k.c}}>{k.v}</div>
          </div>
        ))}
      </div>

      {/* Account type badge */}
      {acc&&(
        <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:14}}>
          <span style={{fontSize:12,color:"#4a5270"}}>Account type:</span>
          <span style={{fontSize:11,padding:"3px 10px",borderRadius:5,
            background:`${TYPE_COLOR[acc.type]}18`,color:TYPE_COLOR[acc.type]}}>
            {acc.type}
          </span>
          <span style={{fontSize:11,padding:"3px 10px",borderRadius:5,
            background:"rgba(201,168,76,.08)",color:"#c9a84c"}}>
            Normal Balance: {acc.nb}
          </span>
        </div>
      )}

      <div style={{...S.card,overflow:"hidden"}}>
        <table>
          <thead>
            <tr style={{background:"rgba(0,0,0,.18)"}}>
              {["Date","Description","Debit","Credit","Running Balance"].map(h=>(
                <th key={h} style={S.th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length===0?(
              <tr><td colSpan={5} style={{padding:32,textAlign:"center",color:"#2a3260",fontSize:12}}>
                No transactions recorded for this account
              </td></tr>
            ):rows.map((r,i)=>(
              <tr key={i} style={{borderBottom:"1px solid rgba(255,255,255,.03)"}}>
                <td style={{...S.td,...S.mono,color:"#4a5270",fontSize:11}}>{r.date}</td>
                <td style={{...S.td,color:"#8090a8"}}>{r.desc}</td>
                <td style={{...S.td,...S.mono,color:"#4ade80",fontSize:12}}>{r.dr>0?usd(r.dr):"—"}</td>
                <td style={{...S.td,...S.mono,color:"#c9a84c",fontSize:12}}>{r.cr>0?usd(r.cr):"—"}</td>
                <td style={{...S.td,...S.mono,fontSize:12,
                  color:r.bal>=0?"#e0e4f0":"#f87171",fontWeight:500}}>
                  {usd(r.bal)}
                </td>
              </tr>
            ))}
          </tbody>
          {rows.length>0&&(
            <tfoot>
              <tr style={{background:"rgba(201,168,76,.05)",borderTop:"2px solid rgba(201,168,76,.2)"}}>
                <td colSpan={2} style={{padding:"12px 18px",...S.serif,fontSize:13,color:"#c9a84c"}}>TOTALS</td>
                <td style={{padding:"12px 18px",...S.mono,color:"#4ade80",fontWeight:500,fontSize:13}}>{usd(totalDr)}</td>
                <td style={{padding:"12px 18px",...S.mono,color:"#c9a84c",fontWeight:500,fontSize:13}}>{usd(totalCr)}</td>
                <td style={{padding:"12px 18px",...S.mono,color:endBal>=0?"#4ade80":"#f87171",fontWeight:600,fontSize:14}}>{usd(endBal)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// TRIAL BALANCE
// ─────────────────────────────────────────────
function TrialBalance({entries,accounts}){
  const rows=useMemo(()=>accounts.map(a=>{
    const b=accountBalance(a,entries);
    return{...a,
      dr:a.nb==="Debit"&&b>0?b:(a.nb==="Credit"&&b<0?Math.abs(b):0),
      cr:a.nb==="Credit"&&b>0?b:(a.nb==="Debit"&&b<0?Math.abs(b):0)
    };
  }).filter(r=>r.dr>0||r.cr>0),[accounts,entries]);

  const tDr=rows.reduce((s,r)=>s+r.dr,0);
  const tCr=rows.reduce((s,r)=>s+r.cr,0);
  const balanced=Math.abs(tDr-tCr)<0.01;

  return(
    <div>
      <PageHeader title="Trial" gold="Balance"
        sub={
          <span style={{color:balanced?"#4ade80":"#f87171",display:"flex",alignItems:"center",gap:6}}>
            <span style={{width:7,height:7,borderRadius:"50%",
              background:balanced?"#4ade80":"#f87171",display:"inline-block"}}/>
            {balanced?"Balanced — debits equal credits":"Does not balance"}
          </span>
        }/>

      <div style={{...S.card,overflow:"hidden"}}>
        <table>
          <thead>
            <tr style={{background:"rgba(0,0,0,.18)"}}>
              {["Account","Type","Debit","Credit"].map(h=>(
                <th key={h} style={S.th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r,i)=>(
              <tr key={i} style={{borderBottom:"1px solid rgba(255,255,255,.03)"}}>
                <td style={{...S.td,color:"#b0b8d0"}}>{r.name}</td>
                <td style={S.td}>
                  <span style={{fontSize:10,padding:"3px 9px",borderRadius:5,
                    background:`${TYPE_COLOR[r.type]}18`,color:TYPE_COLOR[r.type]}}>
                    {r.type}
                  </span>
                </td>
                <td style={{...S.td,...S.mono,color:"#4ade80",fontSize:12}}>
                  {r.dr>0?usd(r.dr):""}
                </td>
                <td style={{...S.td,...S.mono,color:"#c9a84c",fontSize:12}}>
                  {r.cr>0?usd(r.cr):""}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{background:"rgba(201,168,76,.05)",borderTop:"2px solid rgba(201,168,76,.2)"}}>
              <td colSpan={2} style={{padding:"13px 18px",...S.serif,fontSize:14,color:"#c9a84c",fontWeight:600}}>TOTALS</td>
              <td style={{padding:"13px 18px",...S.mono,color:"#4ade80",fontWeight:600,fontSize:14}}>{usd(tDr)}</td>
              <td style={{padding:"13px 18px",...S.mono,color:"#c9a84c",fontWeight:600,fontSize:14}}>{usd(tCr)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {!balanced&&(
        <div style={{marginTop:14,padding:"12px 16px",borderRadius:10,
          background:"rgba(248,113,113,.08)",border:"1px solid rgba(248,113,113,.2)",
          fontSize:12,color:"#f87171"}}>
          ⚠ Discrepancy of {usd(Math.abs(tDr-tCr))} — review journal entries for posting errors.
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// INCOME STATEMENT
// ─────────────────────────────────────────────
function IncomeStatement({entries,accounts}){
  const rev =useMemo(()=>accounts.filter(a=>a.type==="Revenue").map(a=>({...a,b:accountBalance(a,entries)})).filter(a=>a.b!==0),[accounts,entries]);
  const exp =useMemo(()=>accounts.filter(a=>a.type==="Expense").map(a=>({...a,b:accountBalance(a,entries)})).filter(a=>a.b!==0),[accounts,entries]);
  const tRev=rev.reduce((s,a)=>s+a.b,0);
  const tExp=exp.reduce((s,a)=>s+a.b,0);
  const net =tRev-tExp;
  const margin=tRev>0?((net/tRev)*100).toFixed(1):0;

  function Section({title,items,total,c}){
    return(
      <div style={{padding:"20px 28px",borderBottom:"1px solid rgba(255,255,255,.04)"}}>
        <div style={{...S.serif,fontSize:13,color:c,marginBottom:12,letterSpacing:".4px"}}>{title}</div>
        {items.map(a=>(
          <div key={a.id} style={{display:"flex",justifyContent:"space-between",
            padding:"6px 0 6px 18px",borderBottom:"1px solid rgba(255,255,255,.02)"}}>
            <span style={{fontSize:12,color:"#8090a8"}}>{a.name}</span>
            <span style={{...S.mono,fontSize:12,color:c==="#4ade80"?c:"#c0c8d8"}}>{usd(a.b)}</span>
          </div>
        ))}
        <div style={{display:"flex",justifyContent:"space-between",paddingTop:10,marginTop:4,
          borderTop:`1px solid ${c}28`}}>
          <span style={{fontSize:12,color:"#5a6490",fontWeight:500}}>Total {title.split(" ").pop()}</span>
          <span style={{...S.mono,fontSize:13,color:c,fontWeight:500}}>{usd(total)}</span>
        </div>
      </div>
    );
  }

  return(
    <div>
      <PageHeader title="Income" gold="Statement" sub="Apex Financial Co. · Period Jan – Mar 2026"/>

      {/* KPI strip */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:22}}>
        {[
          {l:"Gross Revenue",v:usd(tRev),c:"#4ade80"},
          {l:"Total Expenses",v:`(${usd(tExp)})`,c:"#f87171"},
          {l:`Net ${net>=0?"Income":"Loss"} · ${margin}% margin`,v:usd(Math.abs(net)),c:net>=0?"#4ade80":"#f87171"},
        ].map((k,i)=>(
          <div key={i} style={{...S.card,padding:"16px 20px"}}>
            <div style={{fontSize:9,color:"#4a5270",textTransform:"uppercase",letterSpacing:"1px",marginBottom:8,lineHeight:1.5}}>{k.l}</div>
            <div style={{...S.mono,fontSize:18,color:k.c}}>{k.v}</div>
          </div>
        ))}
      </div>

      <div style={{maxWidth:700,...S.card,overflow:"hidden"}}>
        <Section title="REVENUES" items={rev} total={tRev} c="#4ade80"/>
        <Section title="EXPENSES" items={exp.map(a=>({...a}))} total={tExp} c="#f87171"/>
        <div style={{padding:"20px 28px",background:`rgba(${net>=0?"74,222,128":"248,113,113"},.04)`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div>
              <div style={{...S.serif,fontSize:17,color:net>=0?"#4ade80":"#f87171",marginBottom:4}}>
                Net {net>=0?"Income":"Loss"}
              </div>
              <div style={{fontSize:11,color:"#4a5270"}}>For the period Jan – Mar 2026</div>
            </div>
            <div style={{textAlign:"right"}}>
              <div style={{...S.mono,fontSize:22,color:net>=0?"#4ade80":"#f87171",fontWeight:500}}>
                {usd(Math.abs(net))}
              </div>
              <div style={{fontSize:11,color:net>=0?"#4ade80":"#f87171",marginTop:2}}>{margin}% margin</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// BALANCE SHEET
// ─────────────────────────────────────────────
function BalanceSheet({entries,accounts}){
  const assets =useMemo(()=>accounts.filter(a=>a.type==="Asset")    .map(a=>({...a,b:accountBalance(a,entries)})).filter(a=>a.b!==0),[accounts,entries]);
  const liabs  =useMemo(()=>accounts.filter(a=>a.type==="Liability").map(a=>({...a,b:accountBalance(a,entries)})).filter(a=>a.b!==0),[accounts,entries]);
  const equityA=useMemo(()=>accounts.filter(a=>a.type==="Equity")   .map(a=>({...a,b:accountBalance(a,entries)})).filter(a=>a.b!==0),[accounts,entries]);

  const revAccs=accounts.filter(a=>a.type==="Revenue");
  const expAccs=accounts.filter(a=>a.type==="Expense");
  const netIncome=revAccs.reduce((s,a)=>s+accountBalance(a,entries),0)
                - expAccs.reduce((s,a)=>s+accountBalance(a,entries),0);

  const tAssets =assets.reduce((s,a)=>s+a.b,0);
  const tLiabs  =liabs.reduce((s,a)=>s+a.b,0);
  const tEquity =equityA.reduce((s,a)=>s+a.b,0)+netIncome;
  const balanced=Math.abs(tAssets-(tLiabs+tEquity))<0.01;

  function Col({title,color,children,total,totalLabel}){
    return(
      <div style={{...S.card,padding:"22px 26px"}}>
        <div style={{...S.serif,fontSize:13,color,marginBottom:14,letterSpacing:".5px"}}>{title}</div>
        {children}
        <div style={{display:"flex",justifyContent:"space-between",
          paddingTop:10,marginTop:8,borderTop:`1px solid ${color}28`}}>
          <span style={{fontSize:12,color:"#5a6490",fontWeight:500}}>{totalLabel||`Total ${title.split(" ").pop()}`}</span>
          <span style={{...S.mono,fontSize:13,color,fontWeight:600}}>{usd(total)}</span>
        </div>
      </div>
    );
  }

  function AccRow({a,c}){
    return(
      <div style={{display:"flex",justifyContent:"space-between",
        padding:"6px 0 6px 16px",borderBottom:"1px solid rgba(255,255,255,.02)"}}>
        <span style={{fontSize:12,color:"#8090a8"}}>{a.name}</span>
        <span style={{...S.mono,fontSize:12,color:c||"#b8c0d8"}}>{usd(a.b)}</span>
      </div>
    );
  }

  return(
    <div>
      <PageHeader title="Balance" gold="Sheet"
        sub={
          <span style={{display:"flex",alignItems:"center",gap:8,color:"#4a5270"}}>
            Apex Financial Co. · As of Mar 31, 2026
            <span style={{display:"inline-flex",alignItems:"center",gap:5,
              fontSize:11,color:balanced?"#4ade80":"#f87171"}}>
              <span style={{width:6,height:6,borderRadius:"50%",
                background:balanced?"#4ade80":"#f87171",display:"inline-block"}}/>
              {balanced?"Balanced":"Unbalanced"}
            </span>
          </span>
        }/>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        {/* ASSETS */}
        <Col title="ASSETS" color="#4ade80" total={tAssets}>
          {assets.map(a=><AccRow key={a.id} a={a} c="#4ade80"/>)}
        </Col>

        {/* LIABILITIES + EQUITY */}
        <div style={{...S.card,padding:"22px 26px"}}>
          <div style={{...S.serif,fontSize:13,color:"#f87171",marginBottom:14,letterSpacing:".5px"}}>LIABILITIES</div>
          {liabs.map(a=><div key={a.id} style={{display:"flex",justifyContent:"space-between",
            padding:"6px 0 6px 16px",borderBottom:"1px solid rgba(255,255,255,.02)"}}>
            <span style={{fontSize:12,color:"#8090a8"}}>{a.name}</span>
            <span style={{...S.mono,fontSize:12,color:"#b8c0d8"}}>{usd(a.b)}</span>
          </div>)}
          <div style={{display:"flex",justifyContent:"space-between",
            paddingTop:10,marginTop:8,borderTop:"1px solid rgba(248,113,113,.2)"}}>
            <span style={{fontSize:12,color:"#5a6490",fontWeight:500}}>Total Liabilities</span>
            <span style={{...S.mono,fontSize:13,color:"#f87171",fontWeight:600}}>{usd(tLiabs)}</span>
          </div>

          <div style={{height:1,background:"rgba(201,168,76,.1)",margin:"18px 0"}}/>

          <div style={{...S.serif,fontSize:13,color:"#a78bfa",marginBottom:14,letterSpacing:".5px"}}>EQUITY</div>
          {equityA.map(a=><div key={a.id} style={{display:"flex",justifyContent:"space-between",
            padding:"6px 0 6px 16px",borderBottom:"1px solid rgba(255,255,255,.02)"}}>
            <span style={{fontSize:12,color:"#8090a8"}}>{a.name}</span>
            <span style={{...S.mono,fontSize:12,color:"#b8c0d8"}}>{usd(a.b)}</span>
          </div>)}
          {netIncome!==0&&(
            <div style={{display:"flex",justifyContent:"space-between",
              padding:"6px 0 6px 16px",borderBottom:"1px solid rgba(255,255,255,.02)"}}>
              <span style={{fontSize:12,color:"#8090a8"}}>Net Income (Current Period)</span>
              <span style={{...S.mono,fontSize:12,color:netIncome>=0?"#4ade80":"#f87171"}}>{usd(netIncome)}</span>
            </div>
          )}
          <div style={{display:"flex",justifyContent:"space-between",
            paddingTop:10,marginTop:8,borderTop:"1px solid rgba(167,139,250,.2)"}}>
            <span style={{fontSize:12,color:"#5a6490",fontWeight:500}}>Total Equity</span>
            <span style={{...S.mono,fontSize:13,color:"#a78bfa",fontWeight:600}}>{usd(tEquity)}</span>
          </div>
        </div>
      </div>

      {/* Accounting equation check */}
      <div style={{marginTop:16,padding:"16px 24px",borderRadius:12,
        background:"rgba(201,168,76,.05)",border:"1px solid rgba(201,168,76,.15)",
        display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <span style={{...S.serif,fontSize:14,color:"#c9a84c"}}>
          Assets = Liabilities + Equity
        </span>
        <span style={{...S.mono,fontSize:13,color:balanced?"#4ade80":"#f87171",fontWeight:500}}>
          {usd(tAssets)} = {usd(tLiabs+tEquity)} {balanced?"✓":"✗"}
        </span>
      </div>
    </div>
  );
}
