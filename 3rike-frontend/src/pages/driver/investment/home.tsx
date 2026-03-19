import { useState, useEffect } from 'react';
import {
    Check,
    ChevronDown,
    Minus,
    Plus,
    PieChart,
    Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useNavigate } from "react-router-dom";
import { api } from '@/lib/api';
import { PinConfirmModal } from '@/components/ui/pin-confirm-modal';

// --- Types ---

type Transaction = {
    id: string;
    title: string;
    date: string;
    amount: string;
    status: 'Successful' | 'Pending';
    type: 'fleet' | 'share';
    count: number;
    txId?: string;
};

type Stats = {
    fleets: { owned: number; active: number; completed: number };
    shares: { owned: number; active: number; completed: number };
};

const PRICING = {
    fleet: { unitPrice: 3, label: 'Fleets', addLabel: 'Add fleets' },
    share: { unitPrice: 2, label: 'Shares', addLabel: 'Add Shares' }
};

// --- Main Component ---

export default function InvestmentApp() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<'investment' | 'fleets' | 'shares'>('investment');
    const [purchaseQuantity, setPurchaseQuantity] = useState(2);
    const [isPurchaseFleetMode, setIsPurchaseFleetMode] = useState(true);
    const [showSuccess, setShowSuccess] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [lastTxId, setLastTxId] = useState<string | null>(null);
    const [showPinModal, setShowPinModal] = useState(false);

    // API state
    const [stats, setStats] = useState<Stats>({
        fleets: { owned: 0, active: 0, completed: 0 },
        shares: { owned: 0, active: 0, completed: 0 }
    });
    const [fleetHistory, setFleetHistory] = useState<Transaction[]>([]);
    const [shareHistory, setShareHistory] = useState<Transaction[]>([]);

    // Fetch stats and history
    useEffect(() => {
        const fetchData = async () => {
            try {
                const [statsData, historyData] = await Promise.all([
                    api.investment.stats(),
                    api.investment.history(),
                ]);
                setStats(statsData);
                const transactions: Transaction[] = historyData.map((item) => ({
                    id: item.id,
                    title: `${item.quantity} ${item.type === 'fleet' ? (item.quantity > 1 ? 'Fleets' : 'Fleet') : (item.quantity > 1 ? 'Shares' : 'Share')} Purchased`,
                    date: new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + new Date(item.createdAt).toLocaleTimeString(),
                    amount: `$${item.totalPrice}`,
                    status: 'Successful' as const,
                    type: item.type,
                    count: item.quantity,
                    txId: item.txId,
                }));
                setFleetHistory(transactions.filter(t => t.type === 'fleet'));
                setShareHistory(transactions.filter(t => t.type === 'share'));
            } catch {
                // Silently fail on initial load — data will be empty
            }
        };
        fetchData();
    }, [showSuccess]);

    // Derived
    const currentPurchaseMode = isPurchaseFleetMode ? 'fleet' : 'share';
    const { unitPrice, addLabel } = PRICING[currentPurchaseMode];
    const totalPrice = purchaseQuantity * unitPrice;

    const handleIncrement = () => setPurchaseQuantity((prev) => prev + 1);
    const handleDecrement = () => setPurchaseQuantity((prev) => (prev > 1 ? prev - 1 : 1));
    const togglePurchaseMode = (checked: boolean) => {
        setIsPurchaseFleetMode(checked);
        setPurchaseQuantity(checked ? 2 : 10);
    };

    const handlePurchase = () => {
        setError(null);
        setShowPinModal(true);
    };

    const handlePurchaseAfterPin = async () => {
        setShowPinModal(false);
        setIsLoading(true);
        setError(null);
        try {
            const result = await api.investment.purchase({
                type: currentPurchaseMode,
                quantity: purchaseQuantity,
                totalPrice,
            });
            setLastTxId(result.txId);
            setShowSuccess(true);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Purchase failed');
        } finally {
            setIsLoading(false);
        }
    };

    // --- Success Screen ---
    if (showSuccess) {
        return (
            <div className="min-h-screenflex justify-center items-center p-4">
                <div className="w-full max-w-md bg-white rounded-[30px] overflow-hidden min-h-200 flex flex-col items-center justify-center p-8 text-center relative">
                    <div className="mb-6">
                        <div className="relative mx-auto">
                            <img src="/tricycle-success.svg" alt="Success Rickshaw" className="object-contain" />
                        </div>
                    </div>
                    <h2 className="text-2xl font-extrabold text-black mb-2">Successfully Sent!</h2>
                    <p className="text-gray-400">
                        {purchaseQuantity} {isPurchaseFleetMode ? 'fleets' : 'shares'} successfully purchased
                    </p>
                    {lastTxId && (
                        <div className="mt-4 space-y-2">
                            <p className="text-xs text-gray-400 font-mono break-all">
                                TxID: {lastTxId}
                            </p>
                            <a
                                href={`https://hashscan.io/testnet/transaction/${lastTxId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-[#01C259] underline font-medium"
                            >
                                Verify on HashScan
                            </a>
                        </div>
                    )}
                    <Button
                        variant="ghost"
                        className="absolute top-8 left-6 text-gray-400 hover:text-gray-600"
                        onClick={() => setShowSuccess(false)}
                    >
                        Close
                    </Button>
                </div>
            </div>
        );
    }

    // --- Main Dashboard ---
    return (
        <div className="min-h-screenflex justify-center items-center p-2">
            <div className="w-full bg-white rounded-[30px] overflow-hidden min-h-212.5 flex flex-col relative">

                {/* Header */}
                <header className="pt-6 px-5 pb-2 flex items-center justify-between">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => navigate(-1)}
                        className="w-10 h-10 rounded-full bg-[#F3F8F5] hover:bg-green-50 text-[#01C259]"
                    >
                        <img src="/rounded-back.svg" alt="Back" className="w-10 h-10" />
                    </Button>
                    <div className="flex items-center gap-4 text-xs font-sm">
                        <button onClick={() => setActiveTab('investment')} className={`text-sm transition-colors ${activeTab === 'investment' ? 'text-black font-bold' : 'text-gray-400'}`}>Investment</button>
                        <button onClick={() => setActiveTab('fleets')} className={`text-sm transition-colors ${activeTab === 'fleets' ? 'text-black font-bold' : 'text-gray-400'}`}>Fleets</button>
                        <button onClick={() => setActiveTab('shares')} className={`text-sm transition-colors ${activeTab === 'shares' ? 'text-black font-bold' : 'text-gray-400'}`}>Shares</button>
                    </div>
                    <div className="w-10" />
                </header>

                <div className="flex-1 flex flex-col px-6 pb-8 overflow-y-auto">

                    {/* Tricycle Image */}
                    <div className="mt-4 mb-6 relative bg-white rounded-3xl overflow-hidden aspect-square flex items-center justify-center">
                        <img src="/yellow-tricycle.svg" alt="Yellow Tricycle" className="object-contain w-full h-full scale-100" />
                    </div>
                    <div className="flex gap-4 mb-8">
                        <div className="border-2 border-transparent rounded-xl overflow-hidden w-16 h-16 bg-white p-1">
                            <img src="/small-tricycle.svg" className="w-full h-full object-contain" alt="thumb1" />
                        </div>
                        <div className="border-2 border-transparent rounded-xl overflow-hidden w-16 h-16 bg-white p-1">
                            <img src="/small-tricycle2.svg" className="w-full h-full object-contain" alt="thumb2" />
                        </div>
                    </div>

                    {/* INVESTMENT TAB */}
                    {activeTab === 'investment' && (
                        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <div className="flex items-center justify-between mb-8 px-4">
                                <Button variant="outline" size="icon" onClick={handleDecrement} className="rounded-full h-10 w-10 border-gray-300 hover:bg-gray-100">
                                    <Minus className="h-4 w-4 text-gray-500" />
                                </Button>
                                <div className="flex flex-col items-center">
                                    <span className="text-3xl font-bold text-black">{purchaseQuantity}</span>
                                    <span className="text-xs text-gray-400 uppercase tracking-wide font-medium mt-1">{addLabel}</span>
                                </div>
                                <Button variant="outline" size="icon" onClick={handleIncrement} className="rounded-full h-10 w-10 border-gray-300 hover:bg-gray-100">
                                    <Plus className="h-4 w-4 text-gray-500" />
                                </Button>
                            </div>

                            <div className="flex flex-col items-center gap-3 mb-8">
                                <div className="flex items-center gap-4">
                                    <PieChart className={`w-6 h-6 transition-colors duration-300 ${!isPurchaseFleetMode ? 'text-green-500' : 'text-gray-400'}`} />
                                    <Switch
                                        checked={isPurchaseFleetMode}
                                        onCheckedChange={togglePurchaseMode}
                                        className="data-[state=checked]:bg-green-500 data-[state=unchecked]:bg-green-500 border-2 border-transparent"
                                    />
                                    <img
                                        src={isPurchaseFleetMode ? "/full_moon_fill.svg" : "/full_moon_fill_disabled.svg"}
                                        className="w-6 h-6 transition-all duration-300"
                                        alt="Moon Icon"
                                    />
                                </div>
                                <p className="text-[10px] text-gray-400 text-center">Toggle button to buy either full share or a full fleet</p>
                            </div>

                            {error && (
                                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 text-center">
                                    {error}
                                </div>
                            )}

                            <div className="mt-auto">
                                <Button
                                    onClick={handlePurchase}
                                    disabled={isLoading}
                                    className="w-full bg-[#00C058] hover:bg-[#00a84d] text-white text-lg h-14 rounded-xl shadow-lg shadow-green-100 disabled:opacity-70"
                                >
                                    {isLoading ? (
                                        <span className="flex items-center gap-2">
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                            Processing...
                                        </span>
                                    ) : (
                                        `Purchase for $${totalPrice}`
                                    )}
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* HISTORY TABS */}
                    {(activeTab === 'fleets' || activeTab === 'shares') && (
                        <div className="animate-in fade-in slide-in-from-right-4 duration-500">
                            <Tabs defaultValue="owned" className="w-full">
                                <TabsList className="w-full flex justify-between bg-transparent border-b border-gray-100 rounded-none h-auto p-0 mb-6">
                                    <TabsTrigger value="owned" className="flex-1 pb-3 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-b-[#00C058] text-gray-400 data-[state=active]:text-black font-semibold text-base">
                                        {activeTab === 'fleets' ? 'Fleets Owned' : 'Shares Owned'}
                                    </TabsTrigger>
                                    <TabsTrigger value="history" className="flex-1 pb-3 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-b-[#00C058] text-gray-400 data-[state=active]:text-black font-semibold text-base">
                                        History
                                    </TabsTrigger>
                                </TabsList>

                                <TabsContent value="owned" className="mt-0">
                                    <div className="bg-gray-100 rounded-2xl p-6 space-y-4">
                                        <div className="flex justify-between items-center">
                                            <span className="text-gray-500 italic font-medium text-sm">{activeTab === 'fleets' ? 'Owned' : 'Shares Owned'}</span>
                                            <span className="text-purple-600 font-bold">{activeTab === 'fleets' ? stats.fleets.owned : stats.shares.owned}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-gray-500 italic font-medium text-sm">Active</span>
                                            <span className="text-purple-600 font-bold">{activeTab === 'fleets' ? stats.fleets.active : stats.shares.active}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-gray-500 italic font-medium text-sm">Completed</span>
                                            <span className="text-purple-600 font-bold">{activeTab === 'fleets' ? stats.fleets.completed : stats.shares.completed}</span>
                                        </div>
                                    </div>
                                </TabsContent>

                                <TabsContent value="history" className="mt-0">
                                    <div className="flex justify-between items-center mb-4">
                                        <div className="flex items-center gap-1 font-bold text-lg">History <ChevronDown className="w-4 h-4" /></div>
                                        <div className="flex items-center gap-1 text-sm font-bold">View All <ChevronDown className="w-4 h-4" /></div>
                                    </div>

                                    <div className="space-y-4">
                                        {(activeTab === 'fleets' ? fleetHistory : shareHistory).length === 0 ? (
                                            <p className="text-center text-gray-400 text-sm py-8">No transactions yet</p>
                                        ) : (
                                            (activeTab === 'fleets' ? fleetHistory : shareHistory).map((item) => (
                                                <div key={item.id} className="bg-white rounded-xl border border-gray-100 p-4 shadow-xs flex items-start gap-4">
                                                    <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center shrink-0">
                                                        <Check className="w-5 h-5 text-green-500" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="flex justify-between items-start">
                                                            <h3 className="font-bold text-sm text-gray-900">{item.title}</h3>
                                                            <span className="font-medium text-gray-400 text-sm">{item.amount}</span>
                                                        </div>
                                                        <div className="flex justify-between items-center mt-1">
                                                            <p className="text-xs text-gray-400">{item.date}</p>
                                                            <p className="text-[10px] font-bold text-green-500">{item.status}</p>
                                                        </div>
                                                        {item.txId && (
                                                            <a
                                                                href={`https://hashscan.io/testnet/transaction/${item.txId}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-[10px] text-[#01C259] underline mt-1 block"
                                                            >
                                                                View on HashScan
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </TabsContent>
                            </Tabs>
                        </div>
                    )}
                </div>

                <PinConfirmModal
                    isOpen={showPinModal}
                    onClose={() => setShowPinModal(false)}
                    onConfirm={handlePurchaseAfterPin}
                />
            </div>
        </div>
    );
}
