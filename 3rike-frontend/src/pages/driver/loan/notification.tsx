import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
    ChevronDown,
    Check,
    Info,
    Loader2,
} from "lucide-react";
import { api } from "@/lib/api";

interface Notification {
    id: string;
    title: string;
    message: string;
    type: string;
    category: string;
    amount: number | null;
    read: boolean;
    createdAt: string;
}

interface NotificationGroup {
    month: string;
    items: Notification[];
}

export default function LoanNotification() {
    const navigate = useNavigate();

    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.notifications.list('loan')
            .then(setNotifications)
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const hasNotifications = notifications.length > 0;

    // Group by month
    const notificationGroups: NotificationGroup[] = (() => {
        const groups: Record<string, Notification[]> = {};
        for (const n of notifications) {
            const date = new Date(n.createdAt);
            const monthKey = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
            if (!groups[monthKey]) groups[monthKey] = [];
            groups[monthKey].push(n);
        }
        return Object.entries(groups).map(([month, items]) => ({ month, items }));
    })();

    const getCardStyle = (type: string) => {
        switch (type) {
            case "success":
                return "bg-[#E6F6E9]";
            case "error":
                return "bg-[#FFE9E9]";
            default:
                return "bg-white border-gray-100 shadow-sm";
        }
    };

    const renderIcon = (type: string) => {
        if (type === "success") {
            return (
                <div className="w-10 h-10 rounded-full bg-green-200 flex items-center justify-center text-green-700">
                    <Check size={20} strokeWidth={3} />
                </div>
            );
        }
        if (type === "error") {
            return (
                <div className="w-10 h-10 rounded-full bg-red-200 flex items-center justify-center text-red-600">
                    <Info size={20} strokeWidth={2.5} />
                </div>
            );
        }
        return (
            <img src="/sparkles.svg" alt="Info" className="w-10 h-10" />
        );
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        if (diffMins < 60) return `${diffMins} minutes ago`;
        const diffHours = Math.floor(diffMins / 60);
        if (diffHours < 24) return `${diffHours}hrs ago`;
        const diffDays = Math.floor(diffHours / 24);
        if (diffDays < 30) return `${diffDays} days ago`;
        return `${Math.floor(diffDays / 30)} month${Math.floor(diffDays / 30) > 1 ? 's' : ''} ago`;
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50/50 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-green-500" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50/50 flex flex-col">

            {/* Header */}
            <div className="relative flex items-center justify-center px-6 py-6 w-full pt-10 bg-white">
                <Button
                    variant="ghost"
                    onClick={() => navigate(-1)}
                    className="absolute left-6 p-0 w-10 h-10 rounded-full hover:bg-transparent"
                >
                    <img src="/rounded-back.svg" alt="Back" className="w-10 h-10" />
                </Button>

                <h1 className="text-lg font-semibold text-black">
                    Notification
                </h1>
            </div>

            {/* Main Content */}
            <div className={`flex-1 flex flex-col ${hasNotifications ? 'items-start justify-start' : 'items-center justify-center'} px-4 pb-10 w-full max-w-md mx-auto`}>

                {!hasNotifications ? (
                    <div className="flex flex-col items-center justify-center -mt-20">
                        <div className="relative mb-6">
                            <img src="/empty.svg" alt="empty" className="w-18 h-18" />
                        </div>
                        <h2 className="text-xl font-bold text-black mb-3 text-center">
                            Nothing to See Here
                        </h2>
                        <p className="text-gray-400 text-sm font-normal text-center leading-relaxed max-w-xs">
                            We'll let you know when something comes up.
                        </p>
                    </div>
                ) : (
                    <div className="w-full mt-4 space-y-6">
                        {notificationGroups.map((group) => (
                            <div key={group.month}>
                                <div className="flex items-center gap-2 mb-4">
                                    <h3 className="text-black font-bold text-lg">{group.month}</h3>
                                    <ChevronDown size={18} className="text-black" />
                                </div>

                                <div className="space-y-3">
                                    {group.items.map((item) => (
                                        <div
                                            key={item.id}
                                            className={`p-4 rounded-2xl border ${getCardStyle(item.type)} flex items-start gap-3`}
                                        >
                                            <div className="shrink-0">
                                                {renderIcon(item.type)}
                                            </div>

                                            <div className="flex-1">
                                                <div className="flex justify-between items-start">
                                                    <h4 className={`font-semibold text-sm mb-1 ${item.type === 'error' ? 'text-red-600' : 'text-gray-900'}`}>
                                                        {item.title}
                                                    </h4>
                                                    <span className="text-xs text-gray-400 whitespace-nowrap ml-2">
                                                        {formatTime(item.createdAt)}
                                                    </span>
                                                </div>
                                                <p className={`text-xs leading-relaxed ${item.type === 'error' ? 'text-red-400' : 'text-gray-500'}`}>
                                                    {item.message}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
