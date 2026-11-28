import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { forgotPasswordSchema, type ForgotPasswordSchema } from "@/schemas/auth.schema";
import { useForgotPassword } from "@/hooks/useAuth";
import { getApiErrorMessage } from "@/api/axios";

export default function ForgotPassword() {
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const forgotMutation = useForgotPassword();

  const form = useForm<ForgotPasswordSchema>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordSchema) => {
    try {
      const res = await forgotMutation.mutateAsync(values.email);
      setSubmittedEmail(values.email);
      toast.success(res.message);
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, "Could not send reset link. Please try again."));
    }
  };

  if (submittedEmail) {
    return (
      <div className="w-full max-w-sm mx-auto">
        <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-secondary/40 text-foreground">
          <MailCheck size={18} />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
          If an account exists for <span className="text-foreground">{submittedEmail}</span>, we sent a password reset link. It expires in 1 hour.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Button asChild className="w-full h-9 text-[13px] font-medium">
            <Link to="/login">Back to sign in</Link>
          </Button>
          <button
            type="button"
            onClick={() => setSubmittedEmail(null)}
            className="text-xs text-muted-foreground hover:text-foreground py-2 transition-colors"
          >
            Try another email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Forgot password</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Enter your email and we will send you a reset link.
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[13px] text-muted-foreground">Email</FormLabel>
                <FormControl>
                  <Input
                    placeholder="you@example.com"
                    type="email"
                    autoComplete="email"
                    className="h-9 bg-transparent text-sm"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button
            type="submit"
            disabled={forgotMutation.isPending}
            className="w-full h-9 text-[13px] font-medium"
          >
            {forgotMutation.isPending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              "Send reset link"
            )}
          </Button>
        </form>
      </Form>

      <p className="mt-6 text-center text-[13px] text-muted-foreground">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-foreground hover:underline">
          <ArrowLeft size={13} />
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
