import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from "react-router-dom";
import pin from "@/assets/pin.svg";
import { useState } from "react";
import { EyeClosed, EyeIcon } from "lucide-react";
import { PinInput } from "@/components/ui/pinInput";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";

const formSchema = z.object({
    phone: z.string().min(11, { message: "Please enter a valid phone number" }),
    pin: z
        .string()
        .regex(/^\d{4}$/, { message: "PIN must be 4 digits" }),
});

export default function LoginForm() {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [loading, setLoading] = useState(false);
    const [showPin, setShowPin] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        mode: "onChange",
        defaultValues: {
            phone: "",
            pin: "",
        },
    });
    const { errors } = form.formState;

    const isFormValid = () => {
        const values = form.getValues();
        return (
            values.phone.length >= 11 &&
            values.pin.length === 4 &&
            !errors.phone &&
            !errors.pin
        );
    };

    const handleDone = async () => {
        const isValid = await form.trigger(["phone", "pin"]);
        if (isValid) {
            form.handleSubmit(onSubmit)();
        }
    };

    async function onSubmit(data: z.infer<typeof formSchema>) {
        setLoading(true);
        setError(null);
        try {
            await login(data.phone, data.pin);
            navigate("/driver");
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Login failed');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="fixed inset-0 overflow-y-auto bg-opacity-50 flex md:items-center justify-center">
            <div className="bg-white sm:h-screen md:h-auto md:rounded-xl md:shadow-xl w-full max-w-xl p-6 mt-15">
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)}>
                        <div className="space-y-6">
                            <div className="flex flex-col space-y-4 pt-10">
                                <div className="flex flex-row space-x-3">
                                    <img src={pin} alt="pin" className="w-10 h-10" />
                                    <h1 className="font-extrabold flex flex-col justify-center">Log in</h1>
                                </div>
                            </div>

                            <FormField
                                control={form.control}
                                name="phone"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <Input
                                                placeholder="Phone Number"
                                                {...field}
                                                className="border border-gray-300 w-full h-12"
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="pin"
                                render={({ field }) => (
                                    <FormItem>
                                        <label className="text-sm text-gray-500 mb-2 mt-2 block">
                                            Enter your 4-digit pin
                                        </label>

                                        <div className="flex items-center gap-3">
                                            <PinInput
                                                value={field.value}
                                                onChange={field.onChange}
                                                show={showPin}
                                            />

                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => setShowPin(!showPin)}
                                            >
                                                {showPin ? (
                                                    <EyeIcon className="w-6 h-6" />
                                                ) : (
                                                    <EyeClosed className="w-6 h-6" />
                                                )}
                                            </Button>
                                        </div>

                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <div className="text-end text-sm pb-5 mr-14">
                                <Link to="/forgot-password-phone" className="text-gray-400 font-light">Forgot Password</Link>
                            </div>

                            {error && (
                                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 text-center">
                                    {error}
                                </div>
                            )}

                            <Button
                                className={`
                                    w-full py-6 rounded-md transition
                                    ${isFormValid()
                                    ? "bg-[#01C259] hover:bg-[#019f4a]"
                                    : "bg-[#7BCD8A] cursor-not-allowed"}
                                `}
                                type="button"
                                disabled={!isFormValid() || loading}
                                onClick={handleDone}
                                loading={loading}
                            >
                                Confirm
                            </Button>

                            <div className="text-center text-sm pb-5">
                                Don't have an account?{" "}
                                <Link to="/create-account-rider" className="text-[#01C259] font-extrabold">
                                    Sign up
                                </Link>
                            </div>
                        </div>
                    </form>
                </Form>
            </div>
        </div>
    );
}
