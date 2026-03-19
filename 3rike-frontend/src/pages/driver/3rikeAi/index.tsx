import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormMessage,
} from "@/components/ui/form";
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from "@/components/ui/input";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { useAiChat } from "@/hooks/useAiChat";
import { useRef, useEffect } from "react";

const formSchema = z.object({
    prompt: z.string().min(1, { message: "A prompt is required" }),
});

const suggestions = [
    { icon: "/piggy.svg", alt: "piggy", title: "Payment", text: "Send and recieve money" },
    { icon: "/invest.svg", alt: "invest", title: "Saving", text: "Split 10% Ama funds to saving" },
    { icon: "/chart.svg", alt: "chart", title: "Balance", text: "Give me run down of my balance" },
    { icon: "/loan.svg", alt: "loan", title: "Updates", text: "3rike riders update" },
];

export default function AiDashboard() {
    const navigate = useNavigate();
    const { messages, isLoading, sendMessage } = useAiChat();
    const scrollRef = useRef<HTMLDivElement>(null);

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        mode: "onChange",
        defaultValues: { prompt: "" },
    });

    const promptValue = form.watch("prompt");
    const hasText = promptValue && promptValue.length > 0;
    const hasMessages = messages.length > 0;

    // Auto-scroll to bottom when messages change
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    async function onSubmit(data: z.infer<typeof formSchema>) {
        const text = data.prompt.trim();
        if (!text) return;
        form.reset();
        sendMessage(text);
    }

    const handleCardClick = (text: string) => {
        sendMessage(text);
    };

    return (
        <div className="min-h-screen bg-white flex justify-center">
            <div className="w-full max-w-100 bg-white shadow-2xl overflow-hidden min-h-200 relative pb-10 pt-4 flex flex-col">

                {/* Header */}
                <div className="relative flex items-center pt-10 p-6 shrink-0">
                    <button
                        onClick={() => { navigate(-1); }}
                        className="pt-10 pb-5 absolute left-10 top-1/2 -translate-y-1/2"
                    >
                        <img src="/rounded-back.svg" alt="Back" className="w-10 h-10" />
                    </button>
                    <p className="mx-auto font-medium text-md text-center">
                        Ask 3rike Ai
                    </p>
                </div>

                {/* Scrollable content area */}
                <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 pb-24">
                    {!hasMessages ? (
                        /* Empty state — suggestion cards */
                        <div className="grid grid-cols-2 gap-4 pt-8">
                            {suggestions.map((s) => (
                                <div
                                    key={s.title}
                                    onClick={() => handleCardClick(s.text)}
                                    className="bg-white border-3 border-dashed border-gray-100 rounded-2xl p-4 flex flex-col gap-2 cursor-pointer hover:bg-gray-50 transition-colors active:scale-95 duration-200"
                                >
                                    <div className="w-5 h-5 bg-white/20 rounded-lg flex items-center justify-center mb-2 backdrop-blur-md">
                                        <img src={s.icon} alt={s.alt} className="absolute inset-0 w-full h-full object-cover z-0" />
                                    </div>
                                    <span className="text-gray-800 text-sm font-semibold">{s.title}</span>
                                    <span className="text-gray-400 text-xs font-light">{s.text}</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        /* Chat messages */
                        <div className="space-y-4 pt-4">
                            {messages.map((msg) => (
                                <div
                                    key={msg.id}
                                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                >
                                    <div
                                        className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                                            msg.role === 'user'
                                                ? 'bg-[#00C259] text-white rounded-br-sm'
                                                : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                                        }`}
                                    >
                                        {/* Tool call indicator */}
                                        {msg.toolCall && (
                                            <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                                <span>{msg.toolCall}</span>
                                            </div>
                                        )}

                                        {/* Loading dots */}
                                        {msg.isLoading && !msg.toolCall && !msg.content && (
                                            <div className="flex items-center gap-1">
                                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                            </div>
                                        )}

                                        {/* Message content */}
                                        {msg.content && (
                                            <div className="whitespace-pre-wrap">{msg.content}</div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Input — fixed at bottom */}
                <div className="absolute bottom-0 left-0 w-full bg-white px-5 pb-8 pt-2">
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="relative w-full">
                            <FormField
                                control={form.control}
                                name="prompt"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <div className="relative">
                                                <Input
                                                    placeholder="Hello 3riker! chat to me"
                                                    {...field}
                                                    disabled={isLoading}
                                                    className="w-full h-16 rounded-2xl border border-[#22C55E] bg-[#FAFAFA] pl-6 pr-16 text-gray-600 placeholder:text-gray-400 focus-visible:ring-0 focus-visible:ring-offset-0 text-sm"
                                                />
                                                <Button
                                                    type="submit"
                                                    size="icon"
                                                    disabled={isLoading || !hasText}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#00C259] hover:bg-[#00a049] transition-all duration-200 disabled:opacity-50"
                                                >
                                                    {isLoading ? (
                                                        <Loader2 className="w-5 h-5 text-white animate-spin" />
                                                    ) : (
                                                        <ArrowUpRight className="w-6 h-6 text-white" strokeWidth={2.5} />
                                                    )}
                                                </Button>
                                            </div>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </form>
                    </Form>
                </div>
            </div>
        </div>
    );
}
