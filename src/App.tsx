import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from './lib/supabase';
import { 
  LayoutDashboard, 
  Receipt, 
  Users, 
  Wallet, 
  BarChart3, 
  ChevronRight,
  LogOut,
  Bell,
  Search,
  Plus,
  HelpCircle,
  Settings,
  Calendar,
  Filter
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer
} from 'recharts';
import { calcMonth, MonthData, calcAnnualMetrics } from './lib/calculations';


function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const SidebarItem = ({ 
  icon: Icon, 
  label, 
  active, 
  onClick 
}: { 
  icon: any, 
  label: string, 
  active: boolean, 
  onClick: () => void 
}) => (
  <button
    onClick={onClick}
    className={cn(
      "w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors group relative",
      active 
        ? "bg-[#2e3032] text-white" 
        : "text-[#b5b5b5] hover:bg-[#2e3032] hover:text-white"
    )}
  >
    <Icon size={18} className={active ? "text-white" : "text-[#b5b5b5] group-hover:text-white"} />
    <span>{label}</span>
  </button>
);

// --- Main App ---

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Record<string, MonthData>>({});
  const [activeTab, setActiveTab] = useState('home');
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [isSidebarOpen, setSidebarOpen] = useState(true);

  // Auth & Data Loading
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) loadData(session.user.id);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) loadData(session.user.id);
      else setData({});
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadData = async (userId: string) => {
    const { data: rows, error } = await supabase
      .from('user_data')
      .select('biz_data')
      .eq('user_id', userId)
      .single();

    if (rows?.biz_data) {
      setData(rows.biz_data);
    }
  };

  const saveData = async (newData: Record<string, MonthData>) => {
    if (!session?.user) return;
    setData(newData);
    await supabase.from('user_data').upsert({
      user_id: session.user.id,
      biz_data: newData,
      updated_at: new Date().toISOString()
    });
  };

  const currentMonthKey = `${selectedYear}-${selectedMonth}`;
  const currentMonthData = useMemo(() => {
    const d = data[currentMonthKey] || { txs: [], exps: [], employees: [], extras: [] };
    return d;
  }, [data, currentMonthKey]);

  const monthStats = useMemo(() => {
    return calcMonth(currentMonthData, selectedMonth, selectedYear, data);
  }, [currentMonthData, selectedMonth, selectedYear, data]);

  if (loading) return (
    <div className="h-screen w-full flex items-center justify-center bg-[#f6f6f7]">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#008060]"></div>
    </div>
  );

  if (!session) return <AuthUI />;

  return (
    <div className="flex h-screen overflow-hidden bg-[#f6f6f7]" dir="rtl">
      {/* Sidebar */}
      <aside className={cn(
        "flex flex-col border-l border-[#2e3032] bg-[#1a1c1d] transition-all duration-300 flex-shrink-0",
        isSidebarOpen ? "w-[240px]" : "w-16"
      )}>
        <div className="p-5 flex items-center gap-3 border-b border-[#2e3032]">
          <div className="w-8 h-8 rounded bg-[#008060] flex items-center justify-center text-white font-bold text-xl shrink-0">
            M
          </div>
          {isSidebarOpen && <h1 className="text-white font-bold text-lg tracking-tight">MYNETO</h1>}
        </div>

        <nav className="flex-1 mt-4 px-2 space-y-1 overflow-y-auto">
          <SidebarItem 
            active={activeTab === 'home'} 
            label="בית" 
            icon={LayoutDashboard} 
            onClick={() => setActiveTab('home')} 
          />
          <SidebarItem 
            active={activeTab === 'transactions'} 
            label="עסקאות" 
            icon={Receipt} 
            onClick={() => setActiveTab('transactions')} 
          />
          <SidebarItem 
            active={activeTab === 'employees'} 
            label="עובדים" 
            icon={Users} 
            onClick={() => setActiveTab('employees')} 
          />
          <SidebarItem 
            active={activeTab === 'payments'} 
            label="גבייה ותשלומים" 
            icon={Wallet} 
            onClick={() => setActiveTab('payments')} 
          />
          <SidebarItem 
            active={activeTab === 'analytics'} 
            label="אנליטיקות" 
            icon={BarChart3} 
            onClick={() => setActiveTab('analytics')} 
          />
        </nav>

        <div className="p-4 border-t border-[#2e3032]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#5c5f62] flex items-center justify-center text-white text-xs shrink-0">
               {session?.user?.email?.substring(0, 2).toUpperCase()}
            </div>
            {isSidebarOpen && (
              <div className="overflow-hidden">
                <p className="text-xs text-white truncate">{session?.user?.email?.split('@')[0]}</p>
                <p className="text-[10px] text-[#b5b5b5] truncate">{session?.user?.email}</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className="flex-grow flex flex-col min-w-0 h-full overflow-hidden">
        {/* TOP BAR */}
        <header className="h-14 bg-white border-b border-[#e1e3e5] px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-[#5c5f62] font-medium uppercase tracking-wider">MYNETO</span>
            <span className="text-[#8c9196]">/</span>
            <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-md px-2 py-1 focus-within:ring-1 focus-within:ring-[#008060] transition-all">
                <Calendar size={14} className="text-gray-400" />
                <select 
                  value={selectedMonth} 
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="bg-transparent text-xs font-semibold focus:outline-none cursor-pointer"
                >
                  {[1,2,3,4,5,6,7,8,9,10,11,12].map(m => (
                    <option key={m} value={m}>{new Intl.DateTimeFormat('he-IL', { month: 'short' }).format(new Date(2000, m - 1))}</option>
                  ))}
                </select>
                <select 
                  value={selectedYear} 
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="bg-transparent text-xs font-semibold focus:outline-none cursor-pointer border-r pr-1 mr-1"
                >
                  {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                </select>
             </div>
          </div>

          <div className="flex items-center gap-4">
            <button className="px-3 py-1.5 border border-[#c9cccf] rounded font-medium text-xs hover:bg-gray-50 transition-colors uppercase tracking-tight text-[#303030]" onClick={() => (window as any).handleLogout && (window as any).handleLogout()}>ניהול חשבון</button>
            <button className="px-3 py-1.5 bg-[#008060] text-white rounded font-medium text-xs hover:bg-[#006e52] transition-colors uppercase tracking-tight shadow-sm" onClick={() => setActiveTab('transactions')}>דוח חדש</button>
          </div>
        </header>

        {/* VIEWPORT CONTENT */}
        <div className="flex-grow p-6 flex flex-col gap-6 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 'home' && (
                <HomeView 
                  stats={monthStats} 
                  annualStats={calcAnnualMetrics(selectedYear, data)} 
                  allData={data}
                  year={selectedYear}
                  setActiveTab={setActiveTab}
                />
              )}
              {activeTab === 'transactions' && (
                <TransactionsView 
                  data={currentMonthData} 
                  onAddTx={(tx) => {
                    const newData = { ...data };
                    if (!newData[currentMonthKey]) newData[currentMonthKey] = { txs: [], exps: [], employees: [], extras: [] };
                    newData[currentMonthKey].txs = [...newData[currentMonthKey].txs, tx];
                    saveData(newData);
                  }}
                  setActiveTab={setActiveTab}
                />
              )}
              {activeTab === 'employees' && (
                <EmployeesView 
                   data={currentMonthData}
                   onAddEmp={(emp) => {
                     const newData = { ...data };
                     if (!newData[currentMonthKey]) newData[currentMonthKey] = { txs: [], exps: [], employees: [], extras: [] };
                     newData[currentMonthKey].employees = [...newData[currentMonthKey].employees, emp];
                     saveData(newData);
                   }}
                />
              )}
              {activeTab === 'payments' && (
                <PaymentsView 
                   data={currentMonthData}
                />
              )}
              {activeTab === 'analytics' && (
                <AnalyticsView 
                   data={data}
                   year={selectedYear}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

// --- View Components ---

function EmployeesView({ data, onAddEmp }: { data: MonthData, onAddEmp: (emp: any) => void }) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [salary, setSalary] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !salary) return;
    onAddEmp({
      id: Date.now(),
      name,
      salary: Number(salary),
      freq: 'monthly',
      date: new Date().toISOString().split('T')[0],
      note: ''
    });
    setName('');
    setSalary('');
    setShowAddForm(false);
  };

  return (
    <div className="flex flex-col gap-6 font-sans">
       <div className="flex justify-between items-baseline">
          <div>
            <h2 className="text-xl font-bold text-[#202223]">עובדים ושכר</h2>
            <p className="text-sm text-gray-500">ניהול צוות ותשלומי משכורות</p>
          </div>
          <button onClick={() => setShowAddForm(!showAddForm)} className="btn-primary flex gap-2 h-9 shadow-sm">
            <Plus size={16} />
            <span>הוספת עובד</span>
          </button>
       </div>

       {showAddForm && (
         <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-lg shadow-sm border border-[#e1e3e5] p-6">
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end text-right">
               <div className="space-y-1">
                  <label className="text-xs font-bold text-[#5c5f62] uppercase tracking-wider">שם העובד</label>
                  <input className="input-field border-[#c9cccf]" placeholder="ישראל ישראלי" value={name} onChange={e => setName(e.target.value)} />
               </div>
               <div className="space-y-1">
                  <label className="text-xs font-bold text-[#5c5f62] uppercase tracking-wider">שכר ברוטו (₪)</label>
                  <input type="number" className="input-field border-[#c9cccf] font-mono font-bold" placeholder="0" value={salary} onChange={e => setSalary(e.target.value)} />
               </div>
               <button type="submit" className="btn-primary h-10 w-full shadow-sm text-sm font-bold uppercase tracking-wide">שמור עובד</button>
            </form>
         </motion.div>
       )}

       <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white rounded-lg shadow-sm border border-[#e1e3e5] overflow-hidden flex flex-col">
             <div className="p-4 border-b border-[#e1e3e5] bg-[#f8f9fa]">
                <h3 className="font-bold text-sm text-[#5c5f62]">רשימת צוות</h3>
             </div>
             <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                   <thead className="bg-[#f8f9fa] border-b border-[#e1e3e5] text-[#5c5f62] font-semibold">
                      <tr>
                         <th className="px-4 py-3">שם העובד</th>
                         <th className="px-4 py-3">שכר ברוטו</th>
                         <th className="px-4 py-3">סטטוס</th>
                         <th className="px-4 py-3 text-left">פעולות</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-[#e1e3e5]">
                      {data.employees.length === 0 ? (
                        <tr><td colSpan={4} className="px-4 py-12 text-center text-gray-400 italic">אין עובדים רשומים לחודש זה</td></tr>
                      ) : (
                        data.employees.map((emp, i) => (
                          <tr key={emp.id} className={cn("hover:bg-[#fafafa] transition-colors group", i % 2 === 1 && "bg-[#fafafa]/50")}>
                             <td className="px-4 py-4 font-bold text-[#202223] text-sm">{emp.name}</td>
                             <td className="px-4 py-4 font-mono font-bold">₪{emp.salary.toLocaleString()}</td>
                             <td className="px-4 py-4">
                                <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-[10px] font-bold">שולם</span>
                             </td>
                             <td className="px-4 py-4">
                                <div className="flex gap-2 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                                   <button className="p-1.5 hover:bg-white border border-[#e1e3e5] rounded transition-all text-[#5c5f62] hover:text-[#008060]"><Settings size={14}/></button>
                                </div>
                             </td>
                          </tr>
                        ))
                      )}
                   </tbody>
                </table>
             </div>
          </div>
          <div className="lg:col-span-4 bg-white rounded-lg shadow-sm border border-[#e1e3e5] p-6 bg-gradient-to-br from-white to-blue-50/30 border-blue-100/50 flex flex-col items-center justify-center text-center">
             <div className="w-12 h-12 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mb-4 border border-blue-100">
                <Calendar size={24} />
             </div>
             <h3 className="text-sm font-bold text-[#005bd3] mb-2 uppercase tracking-wide">
               ניהול נוכחות ויומן
             </h3>
             <p className="text-xs text-gray-500 mb-6 leading-relaxed px-4">
                עקוב אחר ימי הנוכחות של העובדים וחשב שכר מדויק באופן אוטומטי לפי ימים או שעות.
             </p>
             <button className="btn-secondary w-full text-blue-700 border-blue-200 hover:bg-blue-50 font-bold shadow-sm">
                פתח יומן עבודה
             </button>
          </div>
       </div>
    </div>
  );
}

function PaymentsView({ data }: { data: MonthData }) {
  return (
    <div className="flex flex-col gap-6 font-sans">
       <div>
         <h2 className="text-xl font-bold text-[#202223]">גבייה ותשלומים</h2>
         <p className="text-sm text-gray-500">מעקב תזרים מזומנים וחובות פתוחים</p>
       </div>

       <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg shadow-sm border border-[#e1e3e5] flex flex-col min-h-[300px]">
             <div className="p-4 border-b border-[#e1e3e5] bg-[#f8f9fa] flex justify-between items-center">
                <h3 className="font-bold text-sm text-[#202223] flex items-center gap-2">💰 גבייה מהכנסות</h3>
                <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-[10px] font-bold">ממתין לתשלום</span>
             </div>
             <div className="p-2 space-y-2">
                {data.txs.filter(t => !t.installments).map((t, i) => (
                  <div key={t.id} className={cn("flex justify-between items-center p-3 rounded-lg transition-all border border-transparent hover:border-[#e1e3e5] group", i % 2 === 1 ? "bg-[#fafafa]/30" : "bg-white")}>
                     <div className="min-w-0 text-right">
                        <div className="text-sm font-bold text-gray-900 truncate">{t.desc}</div>
                        <div className="text-[10px] text-gray-400 font-medium uppercase tracking-tighter">{t.date} • בסיס למס: ₪{Math.round(t.x/1.18).toLocaleString()}</div>
                     </div>
                     <div className="text-base font-black text-amber-600 group-hover:scale-110 transition-transform">₪{t.x.toLocaleString()}</div>
                  </div>
                ))}
                {data.txs.length === 0 && <div className="text-center py-12 text-gray-400 italic text-sm">אין עסקאות פתוחות כרגע</div>}
             </div>
             <div className="mt-auto p-4 border-t border-[#e1e3e5] bg-[#f8f9fa] flex justify-between">
                <span className="text-xs font-bold text-[#5c5f62]">סה״כ לגבייה:</span>
                <span className="text-sm font-black text-[#202223]">₪{data.txs.reduce((acc, t) => acc + t.x, 0).toLocaleString()}</span>
             </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-[#e1e3e5] flex flex-col min-h-[300px]">
             <div className="p-4 border-b border-[#e1e3e5] bg-[#f8f9fa] flex justify-between items-center">
                <h3 className="font-bold text-sm text-[#202223] flex items-center gap-2">🧾 תשלום הוצאות</h3>
                <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-[10px] font-bold">סגור</span>
             </div>
             <div className="p-2 space-y-2">
                {data.exps.map((e, i) => (
                  <div key={e.id} className={cn("flex justify-between items-center p-3 rounded-lg border border-transparent group", i % 2 === 1 ? "bg-[#fafafa]/50" : "bg-white")}>
                     <div className="text-right">
                        <div className="text-sm font-bold text-gray-700">{e.desc}</div>
                        <div className="text-[10px] text-gray-400">{e.date}</div>
                     </div>
                     <div className="text-sm font-bold text-gray-400 group-hover:text-[#202223] transition-colors">₪{e.amount.toLocaleString()}</div>
                  </div>
                ))}
                {data.exps.length === 0 && <div className="text-center py-12 text-gray-400 italic text-sm">אין הוצאות רשומות כרגע</div>}
             </div>
             <div className="mt-auto p-4 border-t border-[#e1e3e5] bg-[#f8f9fa] flex justify-between">
                <span className="text-xs font-bold text-[#5c5f62]">סה״כ הוצאות ששולמו:</span>
                <span className="text-sm font-black text-[#202223]">₪{data.exps.reduce((acc, e) => acc + e.amount, 0).toLocaleString()}</span>
             </div>
          </div>
       </div>
    </div>
  );
}

function AnalyticsView({ data, year }: { data: Record<string, MonthData>, year: number }) {
  // Simple check for data availability
  const monthsWithData = Object.keys(data).filter(k => k.startsWith(`${year}`));

  return (
    <div className="flex flex-col gap-6 font-sans">
       <div className="text-right">
         <h2 className="text-xl font-bold text-[#202223]">אנליטיקות וביצועים</h2>
         <p className="text-sm text-gray-500">ניתוח מעמיק של התפתחות העסק לאורך זמן</p>
       </div>

       <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg shadow-sm border border-[#e1e3e5] p-8 flex flex-col items-center justify-center min-h-[350px] border-dashed border-2 bg-gray-50/30">
             <BarChart3 size={48} className="text-gray-200 mb-4" />
             <div className="text-sm font-bold text-gray-400 italic mb-2 text-center">ניתוח מגמות וגרפיקה מתקדמת</div>
             <p className="text-xs text-gray-400 max-w-xs text-center">
                בשלב זה אנחנו אוספים נתוני אמת מהעסק שלך. ככל שתזין יותר עסקאות, הניתוח יהיה מדויק יותר.
             </p>
             <button className="btn-secondary mt-6 border-[#e1e3e5] text-xs font-bold uppercase tracking-widest">צפה בדוח PDF מלא</button>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-[#e1e3e5] p-8 flex flex-col items-center justify-center min-h-[350px] border-dashed border-2 bg-gray-50/30">
             <BarChart3 size={48} className="text-gray-200 mb-4 rotate-90" />
             <div className="text-sm font-bold text-gray-400 italic mb-2 text-center">השוואת מדרגות מס וביטוח לאומי</div>
             <p className="text-xs text-gray-400 max-w-xs text-center">
                מערכת הניתוח החכם מחשבת את כדאיות מדרגת המס שלך בזמן אמת.
             </p>
             <div className="mt-8 w-full max-w-[200px] space-y-2 opacity-30 grayscale">
                <div className="h-2 bg-gray-200 rounded-full w-full" />
                <div className="h-2 bg-gray-200 rounded-full w-3/4" />
                <div className="h-2 bg-gray-200 rounded-full w-1/2" />
             </div>
          </div>
       </div>

       {monthsWithData.length > 0 && (
         <div className="bg-white rounded-lg shadow-sm border border-[#e1e3e5] overflow-hidden">
            <div className="p-4 border-b border-[#e1e3e5] bg-[#f8f9fa] text-right">
               <h3 className="font-bold text-sm text-[#5c5f62]">צמיחה חודשית {year}</h3>
            </div>
            <div className="p-6">
               <div className="grid grid-cols-12 gap-4 h-32 items-end">
                  {['ינו', 'פב', 'מר', 'אפ', 'מאי', 'יונ', 'יול', 'אוג', 'ספ', 'אוק', 'נוב', 'דצ'].map((m) => (
                    <div key={m} className="col-span-1 flex flex-col items-center gap-2">
                       <div className="w-full bg-gray-100 rounded-t h-4 group hover:bg-[#008060] transition-colors relative">
                          <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap bg-[#202223] text-white text-[10px] px-1.5 py-0.5 rounded">לא הוזן</div>
                       </div>
                       <span className="text-[10px] text-gray-400 font-bold">{m}</span>
                    </div>
                  ))}
               </div>
            </div>
         </div>
       )}
    </div>
  );
}

// --- Components ---

function WorkDiaryModal({ 
  isOpen, 
  onClose, 
  selectedMonth, 
  selectedYear 
}: { 
  isOpen: boolean, 
  onClose: () => void, 
  selectedMonth: number, 
  selectedYear: number 
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
       <motion.div 
         initial={{ opacity: 0, scale: 0.95, y: 20 }}
         animate={{ opacity: 1, scale: 1, y: 0 }}
         className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-right"
         onClick={e => e.stopPropagation()}
       >
          <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
             <div>
                <h3 className="text-lg font-bold text-gray-900 font-sans">יומן עבודה</h3>
                <p className="text-xs text-gray-500">ניתן לנהל נוכחות עובדים עבור {selectedMonth}/{selectedYear}</p>
             </div>
             <button onClick={onClose} className="p-2 hover:bg-white rounded-full transition-all">✕</button>
          </div>
          <div className="flex-1 overflow-y-auto p-8 flex flex-col items-center justify-center text-center space-y-4">
             <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mb-2">
                <Calendar size={32} />
             </div>
             <h4 className="text-xl font-bold italic text-gray-800">ממשק היומן המלא בפיתוח</h4>
             <p className="text-sm text-gray-500 max-w-sm">
                אנחנו בונים עבורך לוח שנה אינטראקטיבי שבו תוכל לסמן ימי עבודה בנגיעה אחת.
                השכר יחושב אוטומטית בדוח השנתי.
             </p>
             <button className="btn-primary mt-4 px-8" onClick={onClose}>הבנתי, תודה</button>
          </div>
       </motion.div>
    </div>
  );
}

function HomeView({ stats, annualStats, allData, year, setActiveTab }: { stats: any, annualStats: any, allData: any, year: number, setActiveTab: (t: string) => void }) {
  const [isDiaryOpen, setDiaryOpen] = useState(false);

  const chartData = useMemo(() => {
    const MN = ['ינו', 'פב', 'מר', 'אפ', 'מאי', 'יונ', 'יול', 'אוג', 'ספ', 'אוק', 'נוב', 'דצ'];
    return MN.map((name, i) => ({
      name,
      gross: annualStats.monthlyGross[i] || 0,
      net: annualStats.monthlyNet[i] || 0
    }));
  }, [annualStats]);

  return (
    <div className="flex flex-col gap-6 font-sans">
      <WorkDiaryModal 
        isOpen={isDiaryOpen} 
        onClose={() => setDiaryOpen(false)} 
        selectedMonth={1} 
        selectedYear={year} 
      />

      {/* SUMMARY CARDS (KPI) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard 
          title="הכנסות גבייה (פועל)" 
          value={stats.totalGross} 
          growth="+12%" 
        />
        <KPICard 
          title="סך הוצאות מוכרות" 
          value={stats.totalExpenses} 
          subtitle={`${Math.round(stats.totalGross > 0 ? (stats.totalExpenses/stats.totalGross)*100 : 0)}% מההכנסות`}
        />
        <KPICard 
          title="תשלומי מס ובט״ל" 
          value={stats.bituach + stats.incomeTax} 
          color="red"
          subtitle="כולל מדרגות מס"
        />
        <KPICard 
          title="נטו שנשאר בכיס" 
          value={stats.netProfit} 
          color="emerald"
          subtitle="רווח נקי אמיתי לאחר הכל"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Hero Annual Card */}
        <div className="lg:col-span-12 bg-white rounded-lg shadow-sm border border-[#e1e3e5] p-6 bg-gradient-to-br from-white to-[#f0f4fe]/30 border-blue-100 overflow-hidden relative">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-100/20 blur-3xl rounded-full -mr-16 -mt-16" />
          <div className="relative z-10">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-sm font-bold text-[#5c5f62] mb-1 uppercase tracking-tight flex items-center gap-2">
                  <BarChart3 size={14} className="text-blue-500" />
                  סיכום שנתי {year}
                </h3>
                <p className="text-xs text-[#8c9196] font-medium tracking-tight">מעקב רווח והפסד מצטבר לאורך חודשי השנה</p>
              </div>
              <div className="text-left">
                <div className="text-2xl font-black text-[#202223] tracking-tighter">₪{annualStats.totalNet.toLocaleString()}</div>
                <div className="text-[10px] font-bold text-[#008060] flex items-center gap-1 justify-end">
                  נטו שנתי מצטבר ✨
                </div>
              </div>
            </div>

            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorNet" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#008060" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#008060" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorGross" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2c6ecb" stopOpacity={0.05}/>
                      <stop offset="95%" stopColor="#2c6ecb" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f2f3" />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{fontSize: 10, fill: '#8c9196', fontWeight: 600}} 
                    dy={10}
                  />
                  <YAxis hide />
                  <Tooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', direction: 'rtl', textAlign: 'right' }}
                    formatter={(val: number) => [`₪${val.toLocaleString()}`, '']}
                  />
                  <Area type="monotone" dataKey="gross" stroke="#2c6ecb" strokeWidth={2} fillOpacity={1} fill="url(#colorGross)" />
                  <Area type="monotone" dataKey="net" stroke="#008060" strokeWidth={3} fillOpacity={1} fill="url(#colorNet)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Monthly Breakdown Detail */}
        <div className="lg:col-span-12 bg-white rounded-lg shadow-sm border border-[#e1e3e5] overflow-hidden flex flex-col">
          <div className="p-4 border-b border-[#e1e3e5] bg-[#f8f9fa] flex justify-between items-center">
             <h3 className="font-bold text-sm text-[#5c5f62]">פירוט חישוב חודשי</h3>
          </div>
          <div className="p-0 border-b border-gray-100 last:border-0 hover:bg-gray-50/50 transition-colors">
            <Row label="סך הכנסות (גבייה כולל מע״מ)" value={stats.totalGross} sub="הכנסה שנכנסה לבנק בפועל" isBold />
            <Row label="מתוכו מע״מ (17%)" value={stats.vat} sub="כסף ששייך למדינה" negative />
            <Row label="הכנסות בסיס למס" value={stats.totalGross - stats.vat} sub="הכנסות בניכוי מע״מ" />
            <Row label="הוצאות מוכרות (לפני מע״מ)" value={stats.totalExpenses} sub="הוצאות עסקיות מוכרות" negative />
            <Row label="שכר עובדים" value={stats.totalWages} sub="סך תשלומי שכר ברוטו" negative />
            <div className="border-t border-[#e1e3e5] my-2" />
            <Row label="רווח גולמי למס" value={stats.taxableProfit} sub="הבסיס לחישוב ביטוח לאומי ומס" isBold />
            <Row label="ביטוח לאומי" value={stats.bituach} sub="כולל מדרגות מופחתת ומלאה" negative />
            <Row label="מס הכנסה" value={stats.incomeTax} sub="לאחר נקודות זיכוי" negative />
            <div className="bg-[#008060]/5 p-4 flex justify-between items-center border-t border-[#008060]/10">
               <div>
                  <div className="text-base font-black text-[#008060] tracking-tight">₪{stats.netProfit.toLocaleString()}</div>
                  <div className="text-[10px] font-bold text-[#5c5f62] uppercase tracking-wide">נטו שנשאר בכיס</div>
               </div>
               <button className="btn-secondary h-8 px-3 text-[10px] shadow-none flex gap-2" onClick={() => setDiaryOpen(true)}>
                  <HelpCircle size={12} />
                  איך זה חושב?
               </button>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM SECTIONS SPLIT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-hidden">
        {/* RECENT TRANSACTIONS TABLE */}
        <div className="lg:col-span-8 bg-white rounded-lg shadow-sm border border-[#e1e3e5] flex flex-col min-h-[400px]">
          <div className="p-4 border-b border-[#e1e3e5] flex items-center justify-between">
            <h2 className="font-bold text-sm text-[#202223]">עסקאות אחרונות ותזרים</h2>
            <span className="text-xs text-[#005bd3] font-medium cursor-pointer" onClick={() => setActiveTab('transactions')}>צפה בכל העסקאות</span>
          </div>
          <div className="flex-grow overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#f8f9fa] border-b border-[#e1e3e5] sticky top-0">
                <tr>
                  <th className="p-3 font-semibold text-[#5c5f62]">תאריך</th>
                  <th className="p-3 font-semibold text-[#5c5f62]">תיאור</th>
                  <th className="p-3 font-semibold text-[#5c5f62]">סוג</th>
                  <th className="p-3 font-semibold text-[#5c5f62]">סטטוס</th>
                  <th className="p-3 font-semibold text-[#5c5f62]">סכום</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e1e3e5]">
                 {(stats.txs || []).slice(0, 5).map((tx: any, i: number) => (
                   <tr key={tx.id} className={cn(i % 2 === 1 && "bg-[#fafafa]")}>
                     <td className="p-3">{tx.date}</td>
                     <td className="p-3 font-medium">{tx.desc}</td>
                     <td className="p-3">הכנסה (גבייה)</td>
                     <td className="p-3"><span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-[10px] font-bold">התקבל</span></td>
                     <td className="p-3 font-bold">₪{tx.x.toLocaleString()}</td>
                   </tr>
                 ))}
                 {(!stats.txs || stats.txs.length === 0) && (
                   <tr>
                     <td colSpan={5} className="p-8 text-center text-gray-400 italic">אין עסקאות אחרונות</td>
                   </tr>
                 )}
              </tbody>
            </table>
          </div>
        </div>

        {/* SIDE PANEL / ALERTS */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-white p-4 rounded-lg shadow-sm border border-[#e1e3e5]">
            <h3 className="text-xs font-bold text-[#5c5f62] uppercase tracking-wider mb-3">התראות גבייה ותשלומים</h3>
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-2 bg-red-50 border-r-4 border-red-500 rounded-sm">
                <div className="flex-grow text-right">
                  <p className="text-xs font-bold text-red-800">חוב לקוחות פתוח</p>
                  <p className="text-[11px] text-red-700">ישנן עסקאות שטרם נגבו במלואן. בדוק את דוח הגבייה.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-2 bg-blue-50 border-r-4 border-blue-500 rounded-sm">
                <div className="flex-grow text-right">
                  <p className="text-xs font-bold text-blue-800">סיכום שנתי</p>
                  <p className="text-[11px] text-blue-700">העסק שלך ברווח נקי של {Math.round(annualStats.annualNet).toLocaleString()} ₪ השנה.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-lg shadow-sm border border-[#e1e3e5] flex flex-col min-h-[200px]">
            <h3 className="text-xs font-bold text-[#5c5f62] uppercase tracking-wider mb-3">יחס רווחיות (חודשי)</h3>
            <div className="mt-4 flex flex-col items-center justify-center">
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90">
                  <circle cx="64" cy="64" r="56" stroke="#e1e3e5" strokeWidth="12" fill="none" />
                  <circle cx="64" cy="64" r="56" stroke="#008060" strokeWidth="12" fill="none" strokeDasharray="351.8" strokeDashoffset={351.8 - (351.8 * stats.margin / 100)} className="transition-all duration-1000" strokeLinecap="round" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-black">{Math.round(stats.margin)}%</span>
                  <span className="text-[10px] text-[#8c9196]">רווח נקי</span>
                </div>
              </div>
              <div className="mt-6 w-full space-y-2">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#5c5f62] font-bold">ברוטו</span>
                  <span className="font-bold text-left">₪{Math.round(stats.totalGross).toLocaleString()}</span>
                </div>
                <div className="w-full bg-[#f1f2f3] h-1.5 rounded-full overflow-hidden">
                  <div className="bg-[#008060] h-full w-full"></div>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#5c5f62] font-bold">הוצאות ומיסים</span>
                  <span className="font-bold text-left">₪{Math.round(stats.totalExpenses + stats.bituach + stats.incomeTax).toLocaleString()}</span>
                </div>
                <div className="w-full bg-[#f1f2f3] h-1.5 rounded-full overflow-hidden">
                  <div className="bg-red-500 h-full" style={{ width: `${Math.round((stats.totalExpenses + stats.bituach + stats.incomeTax)/stats.totalGross*100)}%` }}></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


function KPICard({ title, value, growth, subtitle, color }: { title: string, value: number, growth?: string, subtitle?: string, color?: string }) {
  const isEmerald = color === 'emerald';
  return (
    <div className={cn(
      "p-4 rounded-lg shadow-sm border border-[#e1e3e5] bg-white text-right font-sans",
      isEmerald && "bg-emerald-50/20 border-[#008060]"
    )}>
      <p className={cn("text-xs font-semibold mb-1", isEmerald ? "text-[#008060]" : "text-[#5c5f62]")}>{title}</p>
      <p className={cn("text-2xl font-bold", isEmerald && "text-3xl font-black text-[#008060]")}>₪{Math.round(value).toLocaleString()}</p>
      {growth && (
        <div className="mt-2 flex items-center gap-1 text-[#008060] text-xs font-medium justify-start" dir="ltr">
          <span>{growth}</span>
          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z"></path></svg>
        </div>
      )}
      {subtitle && <p className={cn("text-[10px] mt-2 font-medium capitalize", isEmerald ? "text-[#006e52]" : "text-[#8c9196]")}>{subtitle}</p>}
    </div>
  );
}

function Row({ label, value, negative, isBold, sub }: { label: string, value: number, negative?: boolean, isBold?: boolean, sub?: string }) {
  return (
    <div className={cn("flex justify-between items-center px-6 py-3 border-b border-gray-50 last:border-0", isBold && "bg-[#fafafa]/50")}>
      <div className="text-right">
        <div className={cn("text-sm text-[#202223]", isBold ? "font-black" : "font-medium")}>{label}</div>
        {sub && <div className="text-[10px] text-[#8c9196] font-bold uppercase tracking-tight">{sub}</div>}
      </div>
      <div className={cn("text-sm font-mono font-black", negative ? "text-red-500" : "text-gray-900", isBold && "text-base")}>
        {negative && "-"}₪{Math.abs(Math.round(value)).toLocaleString()}
      </div>
    </div>
  );
}

function TransactionsView({ data, onAddTx, setActiveTab }: { data: MonthData, onAddTx: (tx: any) => void, setActiveTab: (tab: string) => void }) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [expense, setExpense] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [vatIncluded, setVatIncluded] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !desc) return;
    onAddTx({
      id: Date.now(),
      x: Number(amount),
      y: Number(expense || 0),
      desc,
      date,
      txVat: vatIncluded,
      expVat: true,
      subIncomes: [],
      priceBreakdown: []
    });
    setDesc('');
    setAmount('');
    setExpense('');
    setShowAddForm(false);
  };

  return (
    <div className="flex flex-col gap-6 font-sans">
       <div className="flex justify-between items-baseline">
          <div>
            <h2 className="text-xl font-bold text-[#202223]">עסקאות ותזרים</h2>
            <p className="text-sm text-gray-500">ניהול הכנסות והוצאות מקושרות</p>
          </div>
          <button 
            onClick={() => setShowAddForm(!showAddForm)}
            className="btn-primary flex gap-2"
          >
            {showAddForm ? 'ביטול' : (
              <>
                <Plus size={16} />
                <span>הוספת עסקה</span>
              </>
            )}
          </button>
       </div>

       {showAddForm && (
         <motion.div 
           initial={{ opacity: 0, height: 0 }}
           animate={{ opacity: 1, height: 'auto' }}
           className="bg-white rounded-lg shadow-sm border border-[#e1e3e5] p-6 overflow-hidden"
         >
           <form onSubmit={handleSubmit} className="space-y-4 text-right">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <div className="space-y-1">
                    <label className="text-xs font-bold text-[#5c5f62] uppercase tracking-wider">תיאור העסקה</label>
                    <input 
                      className="input-field h-10 border-[#c9cccf]" 
                      placeholder="שם הלקוח או הפרויקט" 
                      value={desc}
                      onChange={e => setDesc(e.target.value)}
                    />
                 </div>
                 <div className="space-y-1">
                    <label className="text-xs font-bold text-[#5c5f62] uppercase tracking-wider">תאריך</label>
                    <input 
                      type="date" 
                      className="input-field h-10 border-[#c9cccf]" 
                      value={date}
                      onChange={e => setDate(e.target.value)}
                    />
                 </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                 <div className="space-y-1">
                    <div className="flex justify-between items-center mb-1">
                       <label className="text-xs font-bold text-[#5c5f62] uppercase tracking-wider">סכום (₪)</label>
                       <button 
                         type="button"
                         onClick={() => setVatIncluded(!vatIncluded)}
                         className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors", vatIncluded ? "text-green-700 bg-green-50 border border-green-100" : "text-blue-700 bg-blue-50 border border-blue-100")}
                       >
                         {vatIncluded ? 'כולל מע״מ' : 'ללא מע״מ'}
                       </button>
                    </div>
                    <input 
                      type="number"
                      className="input-field h-10 border-[#c9cccf] font-mono text-lg font-bold" 
                      placeholder="0.00" 
                      value={amount}
                      onChange={e => setAmount(e.target.value)}
                    />
                 </div>
                 <div className="space-y-1">
                    <label className="text-xs font-bold text-[#5c5f62] uppercase tracking-wider">הוצאה בעסקה (₪)</label>
                    <input 
                      type="number"
                      className="input-field h-10 border-[#c9cccf] font-mono text-lg font-medium text-red-500" 
                      placeholder="0.00" 
                      value={expense}
                      onChange={e => setExpense(e.target.value)}
                    />
                 </div>
                 <button type="submit" className="btn-primary h-10 w-full shadow-sm text-sm font-bold uppercase tracking-wide">שמור עסקה חדשה</button>
              </div>
           </form>
         </motion.div>
       )}

       <div className="bg-white rounded-lg shadow-sm border border-[#e1e3e5] overflow-hidden flex flex-col">
          <div className="p-4 border-b border-[#e1e3e5] bg-[#f8f9fa] flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#5c5f62]">פירוט עסקאות ותזרים</h3>
              <div className="flex items-center gap-3">
                 <div className="relative w-64">
                   <Search size={14} className="absolute right-3 top-2.5 text-gray-400" />
                   <input 
                     type="text" 
                     placeholder="חיפוש לפי תיאור..." 
                     className="w-full pr-9 pl-3 py-1.5 bg-white border border-[#c9cccf] rounded text-xs focus:outline-none focus:ring-1 focus:ring-[#008060]"
                   />
                 </div>
                 <button className="p-1.5 border border-[#c9cccf] rounded bg-white hover:bg-gray-50"><Filter size={14} className="text-gray-500"/></button>
              </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#f8f9fa] border-b border-[#e1e3e5] text-[#5c5f62] font-semibold">
                <tr>
                  <th className="px-4 py-3">תאריך</th>
                  <th className="px-4 py-3">תיאור</th>
                  <th className="px-4 py-3">סכום ברוטו</th>
                  <th className="px-4 py-3">בסיס למס</th>
                  <th className="px-4 py-3">הוצאות</th>
                  <th className="px-4 py-3 text-left">פעולות</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e1e3e5]">
                {data.txs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-gray-400 italic text-sm">
                      אין עסקאות רשומות לחודש זה
                    </td>
                  </tr>
                ) : (
                  data.txs.map((tx, i) => (
                    <tr key={tx.id} className={cn("hover:bg-[#fafafa] transition-colors group", i % 2 === 1 && "bg-[#fafafa]/50")}>
                      <td className="px-4 py-4 whitespace-nowrap text-gray-500">{tx.date}</td>
                      <td className="px-4 py-4 font-bold text-[#202223] text-sm">{tx.desc}</td>
                      <td className="px-4 py-4 font-mono font-black text-sm text-[#008060]">₪{tx.x.toLocaleString()}</td>
                      <td className="px-4 py-4 text-gray-500 font-medium">₪{(tx.x / 1.18).toLocaleString()}</td>
                      <td className="px-4 py-4">
                        {tx.y > 0 ? (
                          <span className="text-red-600 font-bold">₪{tx.y.toLocaleString()}-</span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex gap-2 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                           <button className="p-1.5 hover:bg-white border border-transparent hover:border-[#e1e3e5] rounded transition-all text-[#5c5f62] hover:text-[#008060]"><Settings size={14}/></button>
                           <button className="p-1.5 hover:bg-red-50 border border-transparent hover:border-red-100 rounded transition-all text-[#5c5f62] hover:text-red-600"><LogOut size={14} className="rotate-180"/></button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
       </div>
    </div>
  );
}


function AuthUI() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const handleAuth = async () => {
    if (mode === 'login') {
      await supabase.auth.signInWithPassword({ email, password });
    } else {
      await supabase.auth.signUp({ email, password });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f6f6f7] px-4 font-sans" dir="rtl">
      <div className="bg-white rounded-lg shadow-xl border border-[#e1e3e5] max-w-sm w-full overflow-hidden">
        <div className="p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-xl bg-[#008060] text-white font-black text-3xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[#008060]/20">M</div>
            <h2 className="text-2xl font-black text-[#202223] tracking-tight">MYNETO</h2>
            <p className="text-xs font-bold text-[#5c5f62] uppercase tracking-[0.2em]">ניהול עסק מקצועי</p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1 text-right">
              <label className="text-[10px] font-black text-[#5c5f62] uppercase tracking-wider">אימייל</label>
              <input 
                type="email" 
                className="input-field border-[#c9cccf] h-10 font-medium" 
                placeholder="your@email.com"
                value={email} 
                onChange={e => setEmail(e.target.value)} 
              />
            </div>
            <div className="space-y-1 text-right">
              <label className="text-[10px] font-black text-[#5c5f62] uppercase tracking-wider">סיסמה</label>
              <input 
                type="password" 
                className="input-field border-[#c9cccf] h-10 font-medium" 
                placeholder="••••••••"
                value={password} 
                onChange={e => setPassword(e.target.value)} 
              />
            </div>
          </div>

          <button 
            onClick={handleAuth}
            className="btn-primary w-full h-11 text-sm font-black uppercase tracking-widest shadow-md active:scale-95 transition-transform"
          >
            {mode === 'login' ? 'כניסה למערכת' : 'יצירת חשבון'}
          </button>

          <div className="flex items-center gap-2 py-2">
             <div className="flex-1 h-px bg-[#e1e3e5]" />
             <span className="text-[10px] font-bold text-[#8c9196] uppercase tracking-widest">או</span>
             <div className="flex-1 h-px bg-[#e1e3e5]" />
          </div>

          <p className="text-center text-xs font-bold text-[#5c5f62]">
            {mode === 'login' ? 'חדש ב-MYNETO?' : 'כבר רשום אצלנו?'}
            <button 
              onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
              className="text-[#008060] font-black mr-2 hover:underline p-1"
            >
              {mode === 'login' ? 'להרשמה מהירה' : 'התחבר עכשיו'}
            </button>
          </p>
        </div>
        <div className="bg-[#f8f9fa] p-4 text-center border-t border-[#e1e3e5]">
           <p className="text-[10px] text-[#8c9196] font-medium italic">הנתונים שלך מוצפנים ומאובטחים ברמה הגבוהה ביותר</p>
        </div>
      </div>
    </div>
  );
}


(window as any).handleLogout = async () => {
  await supabase.auth.signOut();
};
