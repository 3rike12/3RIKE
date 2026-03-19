import { useState } from 'react';
import { PinInput } from '@/components/ui/pinInput';
import { Button } from '@/components/ui/button';
import { Loader2, X } from 'lucide-react';
import { api } from '@/lib/api';

interface PinConfirmModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
}

export function PinConfirmModal({ isOpen, onClose, onConfirm }: PinConfirmModalProps) {
    const [pin, setPin] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isVerifying, setIsVerifying] = useState(false);

    if (!isOpen) return null;

    const handleVerify = async () => {
        if (pin.length !== 4) return;

        setIsVerifying(true);
        setError(null);

        try {
            await api.auth.verifyPin(pin);
            setPin('');
            onConfirm();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Invalid PIN');
            setPin('');
        } finally {
            setIsVerifying(false);
        }
    };

    const handleClose = () => {
        setPin('');
        setError(null);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
            <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                onClick={handleClose}
            />

            <div className="relative w-full max-w-md bg-white rounded-t-[32px] sm:rounded-[32px] shadow-2xl p-6 pb-10 animate-in slide-in-from-bottom duration-300">
                {/* Handle bar */}
                <div className="flex justify-center mb-2">
                    <div className="w-12 h-1.5 bg-gray-200 rounded-full" />
                </div>

                {/* Close button */}
                <button
                    onClick={handleClose}
                    className="absolute top-5 right-5 p-2 bg-gray-50 rounded-full hover:bg-gray-100 transition-colors"
                >
                    <X className="w-4 h-4 text-gray-500" />
                </button>

                <div className="flex flex-col items-center pt-4">
                    <h2 className="text-lg font-bold text-black mb-2">Confirm Transaction</h2>
                    <p className="text-sm text-gray-400 mb-8">Enter your 4-digit PIN to proceed</p>

                    <PinInput value={pin} onChange={setPin} />

                    {error && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 text-center w-full">
                            {error}
                        </div>
                    )}

                    <Button
                        onClick={handleVerify}
                        disabled={pin.length !== 4 || isVerifying}
                        className="w-full mt-8 bg-[#01C259] hover:bg-[#019f4a] text-white rounded-xl py-6 text-base font-semibold shadow-lg shadow-green-100 disabled:opacity-70"
                    >
                        {isVerifying ? (
                            <span className="flex items-center gap-2">
                                <Loader2 className="w-5 h-5 animate-spin" />
                                Verifying...
                            </span>
                        ) : (
                            'Confirm'
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}
