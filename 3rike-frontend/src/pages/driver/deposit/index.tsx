
import { useEffect, useState } from "react";
import { ArrowDown, ChevronRight, Copy, ArrowLeft, X, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from '@/lib/api';
import { useAuth } from "@/lib/auth-context";
import { useFlutterwave, closePaymentModal } from "flutterwave-react-v3";

interface DepositModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function DepositModal({ isOpen, onClose }: DepositModalProps) {
    const { user } = useAuth();
    const [isVisible, setIsVisible] = useState(false);
    const [currentView, setCurrentView] = useState<'menu' | 'bank' | 'crypto' | 'onramp'>('menu');
    const [userAccountId, setUserAccountId] = useState<string>('');
    const [copied, setCopied] = useState(false);

    // Onramp state
    const [depositAmount, setDepositAmount] = useState<string>('');
    const [depositStep, setDepositStep] = useState<'amount' | 'processing' | 'success' | 'error'>('amount');
    const [depositError, setDepositError] = useState<string>('');

    useEffect(() => {
        if (isOpen) {
            setIsVisible(true);
            setCurrentView('menu');
            setCopied(false);
            setDepositAmount('');
            setDepositStep('amount');
            setDepositError('');
        } else {
            const timer = setTimeout(() => setIsVisible(false), 300);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
    }, [isOpen]);

    // Fetch user's own Hedera account ID
    useEffect(() => {
        if (isOpen) {
            api.payment.balance().then(data => {
                setUserAccountId(data.accountId);
            }).catch(() => {});
        }
    }, [isOpen]);

    const handleOpenOnramp = () => {
        setCurrentView('onramp');
    };

    const handleCopy = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    // Flutterwave config
    const flutterwaveConfig = {
        public_key: import.meta.env.VITE_FLUTTERWAVE_PUBLIC_KEY || '',
        tx_ref: `3rike-${Date.now()}`,
        amount: Number(depositAmount) || 0,
        currency: 'USD' as const,
        payment_options: 'card,mobilemoney,ussd,banktransfer',
        customer: {
            email: user?.email || 'user@3rike.com',
            phone_number: user?.phone || '',
            name: user ? `${user.firstName} ${user.lastName}` : '',
        },
        customizations: {
            title: '3rike Deposit',
            description: 'Fund your 3rike wallet with USDC',
            logo: '',
        },
        meta: {
            userId: user?.id || '',
        },
    };

    const handleFlutterwavePayment = useFlutterwave(flutterwaveConfig);

    const handleInitiatePayment = () => {
        const amount = Number(depositAmount);
        if (!amount || amount < 1) return;

        handleFlutterwavePayment({
            callback: async (response) => {
                closePaymentModal();

                if (response.status === 'successful') {
                    setDepositStep('processing');
                    try {
                        await api.onramp.verify({
                            transactionId: response.transaction_id,
                            amount,
                        });
                        setDepositStep('success');
                    } catch (err: any) {
                        setDepositError(err.message || 'Failed to credit wallet');
                        setDepositStep('error');
                    }
                } else {
                    setDepositError('Payment was not successful');
                    setDepositStep('error');
                }
            },
            onClose: () => {},
        });
    };

    if (!isVisible && !isOpen) return null;

    // 1. Main Menu
    const renderMenu = () => (
        <div className="flex flex-col items-center text-center animate-in slide-in-from-bottom-10 duration-300">
            <div className="w-20 h-20 rounded-full bg-[#FFF8ED] flex items-center justify-center mb-4">
                <ArrowDown className="w-10 h-10 text-[#EE9C2E]" strokeWidth={2.5} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Deposit</h2>
            <p className="text-gray-400 text-sm font-normal max-w-55 leading-tight mb-8">
                Choose a method below to add funds to your account.
            </p>
            <div className="w-full space-y-4">
                {/* Primary: Bank/Mobile Money */}
                <Button variant="ghost" onClick={handleOpenOnramp} className="w-full h-auto py-4 flex items-center justify-between hover:bg-gray-50 rounded-2xl p-0">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-[#E8FBF0] flex items-center justify-center">
                            <img src="/bank.svg" alt="bank" className="w-6 h-6 object-cover" />
                        </div>
                        <div className="text-left">
                            <h3 className="text-base font-light text-gray-900">Bank / Mobile Money</h3>
                            <p className="text-xs text-gray-400 mt-0.5 font-normal">Pay with local currency, receive USDC</p>
                        </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-gray-300" />
                </Button>

                {/* Direct Crypto */}
                <Button variant="ghost" onClick={() => setCurrentView('crypto')} className="w-full h-auto py-4 flex items-center justify-between hover:bg-gray-50 rounded-2xl p-0">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-[#EFF6FF] flex items-center justify-center">
                            <img src="/crypto.svg" alt="crypto" className="w-6 h-6 object-cover" />
                        </div>
                        <div className="text-left">
                            <h3 className="text-base font-light text-gray-900">Direct Crypto</h3>
                            <p className="text-xs text-gray-400 mt-0.5 font-normal">Send USDC to your Hedera account</p>
                        </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-gray-300" />
                </Button>

                {/* Bank Transfer */}
                <Button variant="ghost" onClick={() => setCurrentView('bank')} className="w-full h-auto py-4 flex items-center justify-between hover:bg-gray-50 rounded-2xl p-0">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-[#F5F3FF] flex items-center justify-center">
                            <img src="/bank.svg" alt="bank" className="w-6 h-6 object-cover" />
                        </div>
                        <div className="text-left">
                            <h3 className="text-base font-light text-gray-900">Bank Transfer</h3>
                            <p className="text-xs text-gray-400 mt-0.5 font-normal">Deposit directly from your bank account</p>
                        </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-gray-300" />
                </Button>
            </div>
        </div>
    );

    // 2. Direct Crypto View — Shows user's own Hedera account (no memo needed)
    const renderCrypto = () => (
        <div className="flex flex-col items-center w-full animate-in slide-in-from-right-10 duration-300">
            <div className="w-full relative flex items-center justify-center mb-2">
                <button onClick={() => setCurrentView('menu')} className="absolute left-0 p-2 text-gray-400 hover:text-gray-600">
                    <ArrowLeft size={20} />
                </button>
                <h2 className="text-xl font-bold text-gray-900">Direct Crypto Deposit</h2>
            </div>
            <p className="text-gray-400 text-xs text-center mb-6">
                Send USDC on Hedera to your personal account below
            </p>

            <div className="bg-white rounded-[32px] w-full max-w-xs flex flex-col items-center pb-6">
                <div className="bg-white rounded-xl">
                    <img src="/qrcode.svg" alt="QR Code" className="w-60 h-60 opacity-90" />
                </div>

                {/* Account ID display */}
                <div className="text-center w-full px-4 mb-4">
                    <p className="text-xs text-gray-500 mb-1">Your Hedera Account</p>
                    <p className="text-lg font-mono font-bold text-gray-900">
                        {userAccountId || '0.0.XXXXX'}
                    </p>
                    <button
                        onClick={() => handleCopy(userAccountId)}
                        className="text-xs font-medium text-[#01C259] hover:text-green-700 transition-colors mt-1"
                    >
                        {copied ? 'Copied!' : 'Copy Address'}
                    </button>
                </div>

                {/* Info box */}
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 w-full text-center">
                    <p className="text-[11px] text-blue-700 font-medium mb-1">
                        No memo required
                    </p>
                    <p className="text-[10px] text-blue-500">
                        This is your personal Hedera account. Send USDC directly — your balance will update automatically.
                    </p>
                </div>
            </div>

            {/* Network info */}
            <div className="w-full mt-4 mb-6">
                <div className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-green-50 border border-green-200">
                    <div className="flex items-center gap-2">
                        <img src="/hedera.svg" alt="hedera" className="w-6 h-6 object-cover" />
                        <span className="text-xs text-gray-700 font-medium">Hedera Network (USDC)</span>
                    </div>
                    <div className="w-4 h-4 rounded-full border-2 border-green-500 flex items-center justify-center">
                        <div className="w-2 h-2 bg-green-500 rounded-full" />
                    </div>
                </div>
            </div>

            <Button
                className="w-full h-14 bg-[#EAEAEA] hover:bg-[#d4d4d4] text-black font-light text-base rounded-xl shadow-none"
                onClick={onClose}
            >
                Done
            </Button>
        </div>
    );

    // 3. Fiat Onramp View — Flutterwave integration
    const renderOnramp = () => {
        if (depositStep === 'processing') {
            return (
                <div className="flex flex-col items-center w-full animate-in fade-in duration-300 py-8">
                    <Loader2 className="w-12 h-12 text-[#01C259] animate-spin mb-4" />
                    <h3 className="text-lg font-semibold text-gray-800 mb-2">Crediting your wallet...</h3>
                    <p className="text-sm text-gray-400 text-center">
                        Your USDC is being sent to your account.
                    </p>
                </div>
            );
        }

        if (depositStep === 'success') {
            return (
                <div className="flex flex-col items-center w-full animate-in fade-in duration-300 py-8">
                    <CheckCircle2 className="w-16 h-16 text-[#01C259] mb-4" />
                    <h3 className="text-lg font-semibold text-gray-800 mb-2">Deposit Successful</h3>
                    <p className="text-sm text-gray-400 text-center mb-6">
                        ${depositAmount} USDC has been added to your wallet.
                    </p>
                    <Button
                        onClick={onClose}
                        className="w-full h-14 bg-[#01C259] hover:bg-[#00a049] text-white font-semibold text-base rounded-xl shadow-none"
                    >
                        Done
                    </Button>
                </div>
            );
        }

        if (depositStep === 'error') {
            return (
                <div className="flex flex-col items-center w-full animate-in fade-in duration-300 py-8">
                    <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mb-4">
                        <X className="w-8 h-8 text-red-500" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-800 mb-2">Deposit Failed</h3>
                    <p className="text-sm text-gray-400 text-center mb-6">
                        {depositError || 'Something went wrong. Please try again.'}
                    </p>
                    <div className="w-full space-y-3">
                        <Button
                            onClick={() => {
                                setDepositStep('amount');
                                setDepositError('');
                            }}
                            className="w-full h-14 bg-[#01C259] hover:bg-[#00a049] text-white font-semibold text-base rounded-xl shadow-none"
                        >
                            Try Again
                        </Button>
                        <Button
                            onClick={onClose}
                            variant="ghost"
                            className="w-full h-14 text-gray-500 font-light text-base rounded-xl"
                        >
                            Cancel
                        </Button>
                    </div>
                </div>
            );
        }

        // Amount input step
        return (
            <div className="flex flex-col items-center w-full animate-in slide-in-from-right-10 duration-300">
                <div className="w-full relative flex items-center justify-center mb-4">
                    <button onClick={() => setCurrentView('menu')} className="absolute left-0 p-2 text-gray-400 hover:text-gray-600">
                        <ArrowLeft size={20} />
                    </button>
                    <h2 className="text-xl font-bold text-gray-900">Buy with Local Currency</h2>
                    <button onClick={onClose} className="absolute right-0 p-2 text-gray-400 hover:text-gray-600">
                        <X size={20} />
                    </button>
                </div>

                <p className="text-gray-400 text-xs text-center mb-6">
                    Enter the amount in USD you'd like to deposit
                </p>

                <div className="w-full mb-6">
                    <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-gray-400">$</span>
                        <input
                            type="number"
                            min="1"
                            step="any"
                            placeholder="0.00"
                            value={depositAmount}
                            onChange={(e) => setDepositAmount(e.target.value)}
                            className="w-full h-16 pl-10 pr-4 text-2xl font-bold text-gray-900 bg-gray-50 border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#01C259] focus:border-transparent text-center"
                        />
                    </div>
                    <p className="text-xs text-gray-400 mt-2 text-center">Minimum deposit: $1.00</p>
                </div>

                <div className="w-full space-y-3">
                    <div className="flex gap-2">
                        {[5, 10, 25, 50].map((preset) => (
                            <button
                                key={preset}
                                onClick={() => setDepositAmount(String(preset))}
                                className="flex-1 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
                            >
                                ${preset}
                            </button>
                        ))}
                    </div>

                    <Button
                        onClick={handleInitiatePayment}
                        disabled={!depositAmount || Number(depositAmount) < 1}
                        className="w-full h-14 bg-[#01C259] hover:bg-[#00a049] text-white font-semibold text-base rounded-xl shadow-none disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Continue to Payment
                    </Button>
                </div>
            </div>
        );
    };

    // 4. Bank View
    const renderBank = () => (
        <div className="flex flex-col items-center w-full animate-in slide-in-from-right-10 duration-300">
            <div className="w-full relative flex items-center justify-center mb-6">
                <button onClick={() => setCurrentView('menu')} className="absolute left-0 p-2 text-gray-400 hover:text-gray-600">
                    <ArrowLeft size={20} />
                </button>
                <h2 className="text-xl font-bold text-gray-900">Bank Transfer</h2>
            </div>
            <div className="w-full bg-gray-50 rounded-2xl p-6 mb-6 text-center space-y-4">
                <p className="text-sm text-gray-500">Transfer to the account below:</p>
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-wider">1234 5678 90</h1>
                    <p className="text-xs text-gray-400 mt-1">GTBank {user?.firstName} {user?.lastName}</p>
                </div>
                <Button variant="outline" size="sm" className="gap-2 h-8 text-xs border-gray-200" onClick={() => handleCopy('1234567890')}>
                    <Copy size={12} /> {copied ? 'Copied!' : 'Copy Number'}
                </Button>
            </div>
            <Button className="w-full h-14 bg-[#01C259] hover:bg-[#00a049] text-white font-semibold text-base rounded-xl shadow-none mt-auto" onClick={onClose}>
                I have sent the money
            </Button>
        </div>
    );

    return (
        <div className="fixed inset-0 z-999 p-5 pb-8 flex items-end justify-center">
            <div
                onClick={onClose}
                className={`absolute inset-0 bg-[#F5F5F5E5] backdrop-blur-sm transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0"}`}
            />
            <div className={`relative w-full bg-white rounded-4xl p-4 pb-8 shadow-2xl transform transition-transform duration-300 ease-out ${isOpen ? "translate-y-0" : "translate-y-full"}`}>
                <div className="mx-auto w-12 h-2 bg-gray-300 rounded-full mb-6" />
                {currentView === 'menu' && renderMenu()}
                {currentView === 'crypto' && renderCrypto()}
                {currentView === 'onramp' && renderOnramp()}
                {currentView === 'bank' && renderBank()}
            </div>
        </div>
    );
}
