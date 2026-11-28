import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Check, Zap, Loader2, ArrowRight, Crown,
  Mic, Server, Infinity as InfinityIcon, BookOpen, ChevronDown, ShieldCheck, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuthContext } from "@/context/AuthContext";
import { getApiErrorMessage } from "@/api/axios";
import { isUserPremium } from "@/lib/plan";
import { createCheckoutSession, createPortalSession, verifyPayment } from "@/api/payment.api";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/ui/motion";

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount?: number;
  currency?: string;
  name: string;
  description: string;
  prefill: { name?: string; email?: string };
  theme: { color: string };
  modal: { ondismiss: () => void };
  subscription_id?: string;
  order_id?: string;
  handler?: (response: RazorpaySuccessResponse) => void | Promise<void>;
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: RazorpayCheckoutOptions) => { open: () => void };
}

const FREE_FEATURES = [
  { icon: BookOpen, text: "3 text interviews / month" },
  { icon: Check, text: "Technical & behavioral types" },
  { icon: Check, text: "AI feedback after each answer" },
  { icon: Check, text: "Full report with Q&A breakdown" },
  { icon: Check, text: "10 resume analyses / day" },
];

const PREMIUM_FEATURES = [
  { icon: InfinityIcon, text: "Unlimited text interviews" },
  { icon: Mic, text: "Voice interviews (speech-to-text)" },
  { icon: Server, text: "System design interviews" },
  { icon: Zap, text: "Hard difficulty mode" },
  { icon: Check, text: "Unlimited resume analyses" },
  { icon: Check, text: "AI feedback after every answer" },
  { icon: Check, text: "Full report with per-question scores" },
  { icon: Check, text: "All interview history" },
];

const PRICING_FAQS = [
  {
    q: "Can I cancel my subscription anytime?",
    a: "Yes, you can cancel your subscription at any time directly with the “Manage subscription” button. Your plan will immediately be updated and recurring charges will stop.",
  },
  {
    q: "How does the 3 free interviews limit work?",
    a: "Free users get 3 full text interview sessions every month. Your quota resets automatically on the first day of each calendar month.",
  },
  {
    q: "Is payment information securely handled?",
    a: "All payment processing is handled securely by Razorpay. PrepView does not store or process your credit card or bank details.",
  },
  {
    q: "What payment methods are supported?",
    a: "Razorpay supports UPI, Credit/Debit Cards (Visa, Mastercard, RuPay), NetBanking, and leading digital wallets.",
  },
];

export default function Pricing() {
  const navigate = useNavigate();
  const { user, refetchUser } = useAuthContext();
  const isPremium = isUserPremium(user);
  const [isLoading, setIsLoading] = useState(false);
  const [isPortalLoading, setIsPortalLoading] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("status") === "cancelled") {
      toast.info("Subscription cancelled. Your account has returned to the Free plan.");
      refetchUser();
      navigate("/pricing", { replace: true });
    }
  }, [navigate, refetchUser]);

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as RazorpayWindow).Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleUpgrade = async () => {
    setIsLoading(true);
    try {
      const isLoaded = await loadRazorpayScript();
      const RazorpayCtor = (window as RazorpayWindow).Razorpay;
      if (!isLoaded || !RazorpayCtor) {
        toast.error("Razorpay SDK failed to load. Check internet connection.");
        setIsLoading(false);
        return;
      }

      const res = await createCheckoutSession();
      const checkoutData = res.data.data;

      const options: RazorpayCheckoutOptions = {
        key: checkoutData.keyId,
        amount: checkoutData.amount,
        currency: checkoutData.currency,
        name: "PrepView Premium",
        description: "Unlimited AI Mock Interviews & Resume Analysis",
        prefill: {
          name: checkoutData.userName,
          email: checkoutData.userEmail,
        },
        theme: {
          color: "#4F7CFF",
        },
        modal: {
          ondismiss: function () {
            setIsLoading(false);
          },
        },
      };

      if (checkoutData.subscriptionId) {
        options.subscription_id = checkoutData.subscriptionId;
        options.handler = async function (response: RazorpaySuccessResponse) {
          toast.success("Subscription activated successfully!");
          refetchUser();
          navigate(`/payment/success?session_id=${response.razorpay_payment_id || checkoutData.subscriptionId}`);
          setIsLoading(false);
        };
      } else {
        options.order_id = checkoutData.orderId;
        options.handler = async function (response: RazorpaySuccessResponse) {
          try {
            await verifyPayment({
              orderId: response.razorpay_order_id ?? checkoutData.orderId ?? "",
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature ?? "",
            });
            toast.success("Payment verified! Account upgraded to Premium.");
            refetchUser();
            navigate(`/payment/success?session_id=${response.razorpay_payment_id}`);
          } catch (err: unknown) {
            toast.error(getApiErrorMessage(err, "Payment verification failed"));
          } finally {
            setIsLoading(false);
          }
        };
      }

      const paymentObject = new RazorpayCtor(options);
      paymentObject.open();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Failed to start checkout"));
      setIsLoading(false);
    }
  };

  const handleManage = async () => {
    if (!window.confirm("Are you sure you want to cancel your Premium subscription? You will lose access to premium features.")) {
      return;
    }
    setIsPortalLoading(true);
    try {
      const res = await createPortalSession();
      if (res.data.data.url) {
        window.location.href = res.data.data.url;
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Failed to open billing portal"));
      setIsPortalLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 sm:py-16 space-y-12">

      {/* Header */}
      <FadeIn>
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-[11px] font-medium text-muted-foreground">
            <Crown size={11} className="text-warning" />
            PrepView Premium
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Level up your prep
          </h1>
          <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
            Get unlimited interviews, voice mode, and every AI tool for less than a coffee a week.
          </p>
        </div>
      </FadeIn>

      {/* Plan Cards */}
      <StaggerContainer stagger={0.1} className="grid gap-6 sm:grid-cols-2">

        {/* Free Card */}
        <StaggerItem>
          <div className={`relative flex flex-col rounded-2xl border bg-card p-6 space-y-5 transition-colors ${!isPremium ? "border-border" : "border-border/60 opacity-60"}`}>
            <div>
              <p className="text-xs font-semibold text-muted-foreground mb-1">Free</p>
              <div className="flex items-end gap-1">
                <span className="text-4xl font-bold tracking-tight font-mono">₹0</span>
                <span className="text-sm text-muted-foreground mb-1">/month</span>
              </div>
              <p className="mt-1 text-[13px] text-muted-foreground">Get started with basic practice</p>
            </div>

            <ul className="space-y-3 flex-1">
              {FREE_FEATURES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2.5 text-[13px] text-muted-foreground">
                  <Icon size={14} className="text-muted-foreground/60 shrink-0 mt-0.5" />
                  {text}
                </li>
              ))}
            </ul>

            <div className="pt-2">
              {!isPremium ? (
                <div className="flex items-center justify-center rounded-lg border border-border bg-secondary h-9 text-[13px] font-medium text-muted-foreground">
                  Current plan
                </div>
              ) : (
                <Link to="/interview/create" className="flex items-center justify-center rounded-lg border border-border bg-secondary h-9 text-[13px] font-medium text-muted-foreground hover:bg-secondary/80 transition-colors">
                  Start practising
                </Link>
              )}
            </div>
          </div>
        </StaggerItem>

        {/* Premium Card */}
        <StaggerItem>
          <div className={`relative flex flex-col rounded-2xl border-2 bg-card p-6 space-y-5 transition-colors ${isPremium ? "border-warning/50" : "border-primary"}`}>

            {/* Badges */}
            {!isPremium && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <span className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-0.5 text-[11px] font-semibold text-primary-foreground shadow-sm">
                  <Zap size={10} /> Most popular
                </span>
              </div>
            )}
            {isPremium && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-warning px-3 py-0.5 text-[11px] font-semibold text-warning-foreground shadow-sm">
                  <Crown size={10} /> Your plan
                </span>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-primary mb-1">Premium</p>
              <div className="flex items-end gap-1">
                <span className="text-4xl font-bold tracking-tight font-mono">₹799</span>
                <span className="text-sm text-muted-foreground mb-1">/month</span>
              </div>
              <p className="mt-1 text-[13px] text-muted-foreground">Unlimited access to all features</p>
            </div>

            <ul className="space-y-3 flex-1">
              {PREMIUM_FEATURES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2.5 text-[13px] text-foreground">
                  <Icon size={14} className="text-primary shrink-0 mt-0.5" />
                  {text}
                </li>
              ))}
            </ul>

            <div className="pt-2">
              {isPremium ? (
                <div className="space-y-2">
                  {user?.planExpiresAt && (
                    <p className="text-center text-[12px] text-muted-foreground">
                      Renews {new Date(user.planExpiresAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                    </p>
                  )}
                  <Button
                    onClick={handleManage}
                    disabled={isPortalLoading}
                    variant="outline"
                    className="w-full h-9 text-[13px] font-medium"
                  >
                    {isPortalLoading ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
                    Manage subscription
                  </Button>
                </div>
              ) : (
                <Button
                  onClick={handleUpgrade}
                  disabled={isLoading}
                  className="w-full h-9 text-[13px] font-medium gap-1.5 shadow-sm shadow-primary/20"
                >
                  {isLoading
                    ? <><Loader2 size={14} className="animate-spin" /> Preparing checkout…</>
                    : <>Upgrade now <ArrowRight size={13} /></>
                  }
                </Button>
              )}
            </div>
          </div>
        </StaggerItem>
      </StaggerContainer>

      {/* Trust Badges */}
      <FadeIn delay={0.2}>
        <div className="flex flex-wrap justify-center gap-6 text-[12px] text-muted-foreground pt-2">
          <span className="flex items-center gap-1.5"><RefreshCw size={12} className="text-success" /> Cancel anytime</span>
          <span className="flex items-center gap-1.5"><ShieldCheck size={12} className="text-success" /> Secure payments via Razorpay</span>
          <span className="flex items-center gap-1.5"><Zap size={12} className="text-success" /> Instant activation</span>
        </div>
      </FadeIn>

      {/* Pricing FAQ Accordion */}
      <FadeIn delay={0.25}>
        <div className="space-y-4 pt-4 border-t border-border/50">
          <h2 className="text-base font-semibold text-center tracking-tight">Frequently asked questions</h2>
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            {PRICING_FAQS.map((faq, i) => {
              const isOpen = activeFaq === i;
              return (
                <div key={i} className="border-b border-border last:border-b-0">
                  <button
                    onClick={() => setActiveFaq(isOpen ? null : i)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-[13px] font-medium text-foreground hover:bg-secondary/30 transition-colors"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown size={14} className={`text-muted-foreground transition-transform duration-200 shrink-0 ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-3.5 text-[12.5px] text-muted-foreground leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </FadeIn>

    </div>
  );
}
