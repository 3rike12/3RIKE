import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
    ChevronDown,
    Check,
    Ban,
    Award,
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

export default function DriverNotification() {
    const navigate = useNavigate();

    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeFilter, setActiveFilter] = useState("All");

    useEffect(() => {
        api.notifications.list()
            .then(setNotifications)
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const hasNotifications = notifications.length > 0;

    // Group notifications by month
    const groupedNotifications: NotificationGroup[] = (() => {
        const groups: Record<string, Notification[]> = {};
        for (const n of notifications) {
            const date = new Date(n.createdAt);
            const monthKey = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
            if (!groups[monthKey]) groups[monthKey] = [];
            groups[monthKey].push(n);
        }
        return Object.entries(groups).map(([month, items]) => ({ month, items }));
    })();

    // Filter
    const filteredGroups = activeFilter === "All"
        ? groupedNotifications
        : groupedNotifications
            .map(group => ({
                ...group,
                items: group.items.filter(item => item.type === activeFilter.toLowerCase()),
            }))
            .filter(group => group.items.length > 0);

    const renderIcon = (type: string) => {
        switch (type) {
            case "success":
                return (
                    <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-500">
                        <Check size={20} strokeWidth={3} />
                    </div>
                );
            case "error":
                return (
                    <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center text-red-500">
                        <Ban size={20} strokeWidth={2.5} className="rotate-90" />
                    </div>
                );
            case "info":
                return (
                    <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                        <Award size={20} strokeWidth={2.5} />
                    </div>
                );
            default:
                return <div className="w-10 h-10 rounded-full bg-gray-100" />;
        }
    };

    const getStatusLabel = (type: string) => {
        if (type === "success") return "Successful";
        if (type === "error") return "Reversed";
        return "Info";
    };

    const getStatusColor = (type: string) => {
        if (type === "success") return "text-green-500";
        if (type === "error") return "text-orange-400";
        return "text-gray-500";
    };

    const getTabStyle = (tabName: string) => {
        const isActive = activeFilter === tabName;
        return `px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
            isActive
            ? "bg-green-100 text-green-600"
            : "bg-white border border-gray-100 text-gray-400 shadow-xs hover:bg-gray-50"
        }`;
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
            ', ' + date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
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

                <h1 className="font-semibold text-sm text-black">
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
                        <h2 className="text-xl font-medium text-black mb-3 text-center">
                            Nothing to See Here
                        </h2>
                        <p className="text-gray-400 text-sm font-normal text-center leading-relaxed max-w-xs">
                            We'll let you know when something comes up.
                        </p>
                    </div>
                ) : (
                    <div className="w-full">

                        {/* Filter Tabs */}
                        <div className="flex items-center gap-2 mb-6 py-2 overflow-x-auto scrollbar-hide">
                            <button
                                onClick={() => setActiveFilter("All")}
                                className={getTabStyle("All")}
                            >
                                All Status
                            </button>
                            <button
                                onClick={() => setActiveFilter("Success")}
                                className={getTabStyle("Success")}
                            >
                                Successful
                            </button>
                            <button
                                onClick={() => setActiveFilter("Info")}
                                className={getTabStyle("Info")}
                            >
                                Info
                            </button>
                            <button
                                onClick={() => setActiveFilter("Error")}
                                className={getTabStyle("Error")}
                            >
                                Reversed
                            </button>
                        </div>

                        {/* Grouped Lists */}
                        <div className="space-y-6">
                            {filteredGroups.length === 0 ? (
                                <div className="text-center py-10 text-gray-400 text-sm">
                                    No notifications found for this filter.
                                </div>
                            ) : (
                                filteredGroups.map((group) => (
                                    <div key={group.month}>
                                        <div className="flex items-center gap-2 mb-4 pl-1">
                                            <h3 className="text-black font-medium text-base">{group.month}</h3>
                                            <ChevronDown size={16} className="text-black" strokeWidth={3} />
                                        </div>

                                        <div className="space-y-3">
                                            {group.items.map((item) => (
                                                <div
                                                    key={item.id}
                                                    className="bg-white p-4 rounded-xl shadow-s border border-gray-50 flex items-start justify-between"
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div className="shrink-0">
                                                            {renderIcon(item.type)}
                                                        </div>
                                                        <div className="flex flex-col gap-1">
                                                            <h4 className="font-medium text-sm text-gray-900 leading-tight">
                                                                {item.title}
                                                            </h4>
                                                            <span className="text-xs text-gray-400 font-medium">
                                                                {formatTime(item.createdAt)}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col items-end gap-1">
                                                        {item.amount != null && (
                                                            <span className="text-gray-500 font-medium text-xs">
                                                                ${item.amount.toLocaleString()}
                                                            </span>
                                                        )}
                                                        <span className={`text-[10px] font-medium ${getStatusColor(item.type)}`}>
                                                            {getStatusLabel(item.type)}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
