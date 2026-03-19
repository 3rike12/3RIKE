import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useNavigate } from "react-router-dom";
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { api } from '@/lib/api';
import { PinConfirmModal } from '@/components/ui/pin-confirm-modal';

const formSchema = z.object({
    amount: z.string().refine((val) => !isNaN(Number(val)) && Number(val) > 0, {
        message: "Please enter a valid amount",
    }),
    duration: z.enum(["7", "14", "30"], {
        message: "Please select a duration",
    }),
});

export default function LoanDashboard() {
    const navigate = useNavigate();
    const [changeCurrency, setChangeCurrency] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showPinModal, setShowPinModal] = useState(false);
    const [pendingFormData, setPendingFormData] = useState<z.infer<typeof formSchema> | null>(null);

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        mode: "onChange",
        defaultValues: {
            amount: "",
            duration: "14",
        },
    });

    const formatWithCommas = (value: string | number | undefined) => {
        if (!value) return "";
        return Number(value).toLocaleString();
    };

    const amountValue = form.watch("amount");
    const durationValue = form.watch("duration");

    const principal = Number(amountValue) || 0;
    const interestRate = 0.05;
    const processingFeeRate = 0.0015;

    const interest = principal * interestRate;
    const processingFee = principal > 0 ? Math.ceil(principal * processingFeeRate) + 1 : 0;
    const totalPayback = principal + interest + processingFee;

    const currencySymbol = changeCurrency ? "$" : "₵";

    function onSubmit(data: z.infer<typeof formSchema>) {
        setError(null);
        setPendingFormData(data);
        setShowPinModal(true);
    }

    async function submitLoanAfterPin() {
        setShowPinModal(false);
        if (!pendingFormData) return;

        setIsSubmitting(true);
        setError(null);

        const data = pendingFormData;
        const date = new Date();
        date.setDate(date.getDate() + Number(durationValue));
        const formattedDueDate = date.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });

        try {
            const result = await api.loan.request({
                amount: principal,
                duration: Number(data.duration),
                interest,
                processingFee,
                totalPayback,
                currencySymbol,
                dueDate: formattedDueDate,
            });

            navigate('/driver/loan/submitted', {
                state: {
                    principal,
                    interest,
                    processingFee,
                    totalPayback,
                    currencySymbol,
                    dueDate: formattedDueDate,
                    loanId: result.loanId,
                    txId: result.txId,
                    topicSequenceNumber: result.topicSequenceNumber,
                }
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to submit loan request');
        } finally {
            setIsSubmitting(false);
            setPendingFormData(null);
        }
    }

    const durations = [
        { label: "7 Days", sub: "Weekly", val: "7" },
        { label: "14 Days", sub: "Bi-Weekly", val: "14" },
        { label: "30 Days", sub: "Monthly", val: "30" },
    ];

    const goToNotification = () => {
        navigate("/driver/loan/notification");
    };

    return (
        <div className="min-h-screen bg-white flex justify-center">
            <div className="w-full max-w-md bg-white shadow-2xl overflow-hidden min-h-screen relative pb-10">

                {/* Header */}
                <div className="pt-10 px-5 p-6">
                    <div className="flex items-center justify-between w-full">
                        <Button variant="link" onClick={() => navigate(-1)} className="p-0">
                            <img src="/rounded-back.svg" alt="Back" className="w-10 h-10" />
                        </Button>
                        <p className="font-medium text-xl text-center">Loan</p>
                        <Button variant="link" onClick={goToNotification} className="p-0">
                            <img src="/notification.svg" alt="Back" className="w-10 h-10" />
                        </Button>
                    </div>
                </div>

                <div className="px-5 space-y-4">

                    {/* Balance Card */}
                    <div className="relative w-full h-40 rounded-3xl p-6 text-white overflow-hidden">
                        <img src="/earnings-banner.svg" alt="Card Background" className="absolute inset-0 w-full h-full bg-[#00C258] object-cover z-0" />
                        <div className="relative z-10 flex h-full flex-col items-center justify-center">
                            <div className="mb-1 flex items-center">
                                <span className="text-sm font-light tracking-wide text-green-50">Maximum Eligible Limit</span>
                            </div>
                            <div className="relative flex w-full items-center justify-center">
                                <h1 className="text-4xl font-bold">
                                    {changeCurrency ? "$ 1,500.00" : "₵ 16,000.00"}
                                </h1>
                                <div className="absolute -right-2 flex items-center">
                                    <Switch
                                        checked={changeCurrency}
                                        onCheckedChange={setChangeCurrency}
                                        className="h-6 w-11 -rotate-90 border-8 border-transparent data-[state=checked]:bg-green-900/20 data-[state=unchecked]:bg-green-900/20"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* FORM */}
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">

                            <div className="space-y-4">
                                <FormField
                                    control={form.control}
                                    name="amount"
                                    render={({ field }) => (
                                        <FormItem>
                                            <div className="bg-gray-50 rounded-xl px-4 py-2 border border-gray-100 focus-within:ring-1 focus-within:ring-green-500 transition-all">
                                                <label className="text-xs text-gray-400 font-medium ml-1">Enter amount</label>
                                                <FormControl>
                                                    <Input
                                                        type="text"
                                                        inputMode="numeric"
                                                        pattern="[0-9,]*"
                                                        className="border-none shadow-none bg-transparent h-6 text-xl font-sm text-gray-800 placeholder:text-gray-300 focus-visible:ring-0 px-1"
                                                        value={formatWithCommas(field.value)}
                                                        onChange={(e) => {
                                                            const raw = e.target.value.replace(/,/g, "");
                                                            if (!isNaN(Number(raw))) {
                                                                field.onChange(raw);
                                                            }
                                                        }}
                                                    />
                                                </FormControl>
                                            </div>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            {/* Duration Selector */}
                            <FormField
                                control={form.control}
                                name="duration"
                                render={({ field }) => (
                                    <FormItem className="space-y-0">
                                        <div className="grid grid-cols-3 gap-3 pt-3">
                                            {durations.map((item) => {
                                                const isSelected = field.value === item.val;
                                                const isPopular = item.val === "14";
                                                return (
                                                    <div
                                                        key={item.val}
                                                        onClick={() => field.onChange(item.val)}
                                                        className={`relative cursor-pointer rounded-xl py-4 flex flex-col items-center justify-center transition-all border ${isSelected ? "bg-[#FDF5EA] border-[#EE9C2E] border-dashed border shadow-sm" : "bg-gray-50 border-transparent text-gray-500"}`}
                                                    >
                                                        {isPopular && (
                                                            <div className={`absolute -top-3 px-3 py-0.5 h-7 flex items-center rounded-full text-[10px] font-light shadow-sm transition-all ${isSelected ? "bg-[#EE9C2E] text-white" : "bg-[#D5D5D5] text-white"}`}>
                                                                Popular
                                                            </div>
                                                        )}
                                                        <span className={`text-sm font-bold ${isSelected ? "text-[#EE9C2E]" : "text-gray-900"}`}>{item.label}</span>
                                                        <span className={`text-[10px] ${isSelected ? "text-gray-400" : "text-gray-400"}`}>{item.sub}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </FormItem>
                                )}
                            />

                            {/* Loan Summary */}
                            <div className="bg-gray-50 rounded-2xl p-6 space-y-4 border border-gray-100/50">
                                <div className="flex items-center gap-2 mb-2">
                                    <img src="/loan_summary.svg" alt="Back" className="w-5 h-5" />
                                    <h3 className="font-bold text-gray-900 text-sm">Loan Summary</h3>
                                </div>
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-[#909090] italic font-light">Principal Amount</span>
                                        <span className="font-medium text-gray-700">{currencySymbol} {principal.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-[#909090] italic font-light">Interest (5%)</span>
                                        <span className="font-medium text-gray-700">{currencySymbol} {interest.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-[#909090] italic font-light">Processing Fee</span>
                                        <span className="font-medium text-gray-700">{currencySymbol} {processingFee.toLocaleString()}</span>
                                    </div>
                                </div>
                                <div className="h-px bg-gray-200 my-2" />
                                <div className="flex justify-between items-center">
                                    <span className="font-bold text-gray-900 text-sm">Total Pay-back</span>
                                    <span className="font-bold text-[#00C258] text-lg">{currencySymbol} {totalPayback.toLocaleString()}</span>
                                </div>
                                <div className="text-right">
                                    <span className="text-[10px] text-[#C8C8C8] flex justify-end items-center gap-1">
                                        Due date: {(() => {
                                            const date = new Date();
                                            date.setDate(date.getDate() + Number(durationValue));
                                            return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
                                        })()}
                                    </span>
                                </div>
                            </div>

                            {error && (
                                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 text-center">
                                    {error}
                                </div>
                            )}

                            <Button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full bg-[#01C259] hover:bg-[#019f4a] text-white rounded-xl py-6 text-base font-semibold shadow-lg shadow-green-100 transition-all mt-4 disabled:opacity-70"
                            >
                                {isSubmitting ? (
                                    <span className="flex items-center gap-2">
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        Submitting...
                                    </span>
                                ) : (
                                    'Submit Request'
                                )}
                            </Button>

                        </form>
                    </Form>

                </div>

                <PinConfirmModal
                    isOpen={showPinModal}
                    onClose={() => setShowPinModal(false)}
                    onConfirm={submitLoanAfterPin}
                />
            </div>
        </div>
    );
}
