import React, { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { Activity, AlertTriangle, CheckCircle, DollarSign, PauseCircle, PlayCircle, RefreshCw, Settings, Shield } from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'motion/react';

interface Log {
  id: number;
  wallet_address: string;
  ip_address: string;
  transaction_hash: string | null;
  amount: string;
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
  error_message: string | null;
  created_at: string;
}

interface Stats {
  totalDisbursed: number;
  totalTransactions: number;
  failedTransactions: number;
  walletBalance: string;
  config: {
    minFunding: string;
    maxFunding: string;
    isPaused: boolean;
  };
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [configForm, setConfigForm] = useState({ min: '', max: '' });

  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [statsRes, logsRes, balanceRes] = await Promise.all([
        fetch('/api/v1/stats'),
        fetch('/api/v1/logs'),
        fetch('/api/v1/balance')
      ]);

      if (!statsRes.ok) throw new Error(`Stats API error: ${statsRes.statusText}`);
      if (!logsRes.ok) throw new Error(`Logs API error: ${logsRes.statusText}`);
      // Balance might fail if config is missing, but we can tolerate it
      
      const statsData = await statsRes.json();
      const logsData = await logsRes.json();
      const balanceData = balanceRes.ok ? await balanceRes.json() : { balance: 'N/A' };

      if (statsData.error) throw new Error(statsData.error);

      setStats({ ...statsData, walletBalance: balanceData.balance });
      setLogs(Array.isArray(logsData) ? logsData : []);
      
      if (statsData.config) {
        setConfigForm({
          min: statsData.config.minFunding,
          max: statsData.config.maxFunding
        });
      }
    } catch (err: any) {
      console.error("Failed to fetch data", err);
      setError(err.message || "Failed to load dashboard data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, []);

  const handleConfigUpdate = async (key: string, value: string) => {
    try {
      const res = await fetch('/api/v1/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value })
      });
      if (!res.ok) throw new Error('Failed to update config');
      fetchData();
    } catch (error) {
      console.error("Failed to update config", error);
      alert("Failed to update configuration");
    }
  };

  const togglePause = () => {
    if (!stats?.config) return;
    handleConfigUpdate('IS_PAUSED', (!stats.config.isPaused).toString());
  };

  const updateLimits = () => {
    handleConfigUpdate('MIN_FUNDING', configForm.min);
    handleConfigUpdate('MAX_FUNDING', configForm.max);
  };

  if (loading && !stats && !error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="bg-white p-8 rounded-xl shadow-sm border border-rose-200 text-center max-w-md">
          <AlertTriangle className="h-12 w-12 text-rose-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Connection Error</h2>
          <p className="text-slate-600 mb-6">{error}</p>
          <button 
            onClick={fetchData}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <Activity className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Gas Station Admin</h1>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex items-center gap-2 px-3 py-1 bg-slate-100 rounded-full text-sm font-medium text-slate-600">
                <span className={`h-2 w-2 rounded-full ${stats?.config?.isPaused ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
                {stats?.config?.isPaused ? 'Paused' : 'Active'}
             </div>
             <button 
               onClick={fetchData} 
               className={`p-2 text-slate-400 hover:text-indigo-600 transition-colors ${refreshing ? 'animate-spin' : ''}`}
             >
               <RefreshCw className="h-5 w-5" />
             </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Stats Grid */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          <StatCard 
            title="Total Disbursed" 
            value={`${stats?.totalDisbursed.toFixed(4)} ETH`} 
            icon={<DollarSign className="h-5 w-5 text-indigo-600" />} 
          />
          <StatCard 
            title="Wallet Balance" 
            value={`${stats?.walletBalance ? parseFloat(stats.walletBalance).toFixed(4) : '---'} ETH`} 
            icon={<Shield className="h-5 w-5 text-emerald-600" />} 
            alert={stats?.walletBalance && parseFloat(stats.walletBalance) < 0.1}
          />
          <StatCard 
            title="Total Transactions" 
            value={stats?.totalTransactions.toString() || '0'} 
            icon={<Activity className="h-5 w-5 text-blue-600" />} 
          />
          <StatCard 
            title="Failed Requests" 
            value={stats?.failedTransactions.toString() || '0'} 
            icon={<AlertTriangle className="h-5 w-5 text-rose-600" />} 
            alert={stats && stats.failedTransactions > 0}
          />
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Controls */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="lg:col-span-1 space-y-6"
          >
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Settings className="h-5 w-5 text-slate-400" />
                Configuration
              </h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Min Funding (ETH)</label>
                  <input 
                    type="number" 
                    step="0.001"
                    value={configForm.min}
                    onChange={(e) => setConfigForm({...configForm, min: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Max Funding (ETH)</label>
                  <input 
                    type="number" 
                    step="0.001"
                    value={configForm.max}
                    onChange={(e) => setConfigForm({...configForm, max: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  />
                </div>
                <button 
                  onClick={updateLimits}
                  className="w-full py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors font-medium"
                >
                  Update Limits
                </button>

                <div className="pt-4 border-t border-slate-100 mt-4">
                  <button 
                    onClick={togglePause}
                    className={`w-full py-3 rounded-lg flex items-center justify-center gap-2 font-medium transition-colors ${
                      stats?.config?.isPaused 
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' 
                        : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                    }`}
                  >
                    {stats?.config?.isPaused ? (
                      <>
                        <PlayCircle className="h-5 w-5" />
                        Resume Funding
                      </>
                    ) : (
                      <>
                        <PauseCircle className="h-5 w-5" />
                        Pause Funding
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Test */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
               <h2 className="text-lg font-semibold mb-4">Test Faucet</h2>
               <p className="text-sm text-slate-500 mb-4">
                 Manually trigger a funding request to a test address.
               </p>
               <form onSubmit={async (e) => {
                 e.preventDefault();
                 const formData = new FormData(e.currentTarget);
                 const address = formData.get('address') as string;
                 const apiKey = formData.get('apiKey') as string;
                 try {
                   const res = await fetch('/api/v1/fund-new-wallet', {
                     method: 'POST',
                     headers: { 'Content-Type': 'application/json' },
                     body: JSON.stringify({ walletAddress: address, apiKey })
                   });
                   const data = await res.json();
                   alert(JSON.stringify(data));
                   fetchData();
                 } catch (err) {
                   alert('Error: ' + err);
                 }
               }}>
                 <input 
                    name="address"
                    placeholder="Wallet Address (0x...)" 
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg mb-3 text-sm"
                    required
                 />
                 <input 
                    name="apiKey"
                    placeholder="API Key (Optional)" 
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg mb-3 text-sm"
                 />
                 <button type="submit" className="w-full py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium">
                   Fund Wallet
                 </button>
               </form>
            </div>
          </motion.div>

          {/* Logs Table */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="lg:col-span-2"
          >
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
                <h2 className="text-lg font-semibold">Audit Logs</h2>
                <span className="text-xs font-mono text-slate-400">Latest 50</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-500 font-medium">
                    <tr>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3">Wallet</th>
                      <th className="px-6 py-3">Amount</th>
                      <th className="px-6 py-3">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-3">
                          <StatusBadge status={log.status} />
                        </td>
                        <td className="px-6 py-3 font-mono text-slate-600">
                          {log.wallet_address.slice(0, 6)}...{log.wallet_address.slice(-4)}
                          {log.transaction_hash && (
                            <a 
                              href={`https://sepolia.etherscan.io/tx/${log.transaction_hash}`} 
                              target="_blank" 
                              rel="noreferrer"
                              className="ml-2 text-indigo-600 hover:underline text-xs"
                            >
                              View
                            </a>
                          )}
                        </td>
                        <td className="px-6 py-3 font-medium text-slate-900">{log.amount} ETH</td>
                        <td className="px-6 py-3 text-slate-500">
                          {format(new Date(log.created_at), 'MMM d, HH:mm:ss')}
                        </td>
                      </tr>
                    ))}
                    {logs.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-6 py-8 text-center text-slate-400">
                          No transactions found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>

        </div>
      </main>
    </div>
  );
}

function StatCard({ title, value, icon, alert }: { title: string, value: string, icon: React.ReactNode, alert?: boolean }) {
  return (
    <div className={`bg-white p-6 rounded-xl shadow-sm border ${alert ? 'border-rose-200 bg-rose-50' : 'border-slate-200'}`}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm font-medium text-slate-500">{title}</span>
        {icon}
      </div>
      <div className={`text-2xl font-bold ${alert ? 'text-rose-700' : 'text-slate-900'}`}>
        {value}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'SUCCESS') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
        <CheckCircle className="w-3 h-3 mr-1" /> Success
      </span>
    );
  }
  if (status === 'FAILED') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800">
        <AlertTriangle className="w-3 h-3 mr-1" /> Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
      Pending
    </span>
  );
}
