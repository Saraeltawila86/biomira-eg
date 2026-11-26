import React, { useState } from "react";
import { Link } from "@/lib/router";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPlus, Mail, Lock, Loader2 } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import AuthLayout from "@/components/AuthLayout";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import GoogleIcon from "@/components/GoogleIcon";
import AppleIcon from "@/components/AppleIcon";
import { toast } from "@/components/ui/use-toast";
import { safeReturnTo } from "@/lib/authReturnTo";
import { Checkbox } from "@/components/ui/checkbox";
import { markPendingAcceptance, recordPendingAcceptance } from "@/lib/terms";
import { useI18n } from "@/lib/i18n";
import ProfileFormFields from "@/components/instahealth/profile/ProfileFormFields";
import { profileError } from "@/lib/profile";
import { TERMS_VERSION } from "@/lib/appConfig";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showOtp, setShowOtp] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const { t, lang } = useI18n();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!accepted) {
      setError(t("terms.mustAgree"));
      return;
    }
    const profileIssue = profileError(dob, gender);
    if (profileIssue) {
      setError(t(profileIssue));
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    markPendingAcceptance(lang);
    setLoading(true);
    try {
      await api.auth.register({
        email,
        password,
        returnTo: safeReturnTo(),
        // Saved with the new account, so the profile and terms acceptance survive
        // the email-verification link even when it opens in another tab.
        data: {
          date_of_birth: dob,
          gender,
          language: lang,
          terms_version: TERMS_VERSION,
          terms_accepted_at: new Date().toISOString(),
        },
      });
      setShowOtp(true);
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setError("");
    setLoading(true);
    try {
      const result = await api.auth.verifyOtp({ email, otpCode });
      if (result?.access_token) {
        api.auth.setToken(result.access_token);
        await recordPendingAcceptance().catch(() => null);
        await api.auth.updateMe({ date_of_birth: dob, gender }).catch(() => null);
      }
      window.location.href = safeReturnTo();
    } catch (err) {
      setError(err.message || "Invalid verification code");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    try {
      await api.auth.resendOtp(email);
      toast({
        title: "Code sent",
        description: "Check your email for the new code.",
      });
    } catch (err) {
      setError(err.message || "Failed to resend code");
    }
  };

  const socialLogin = (provider) => {
    if (!accepted) {
      setError(t("terms.mustAgree"));
      return;
    }
    markPendingAcceptance(lang);
    api.auth.loginWithProvider(provider, safeReturnTo());
  };
  const handleGoogle = () => socialLogin("google");
  const handleApple = () => socialLogin("apple");

  if (showOtp) {
    return (
      <AuthLayout
        icon={Mail}
        title="Verify your Biomira email"
        subtitle={`We sent a verification email to ${email}. Open the link in it, or enter the 6-digit code if your email shows one.`}
      >
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            {error}
          </div>
        )}
        <div className="flex justify-center mb-6">
          <InputOTP
            maxLength={6}
            value={otpCode}
            onChange={setOtpCode}
            autoFocus
            autoComplete="one-time-code"
          >
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
        </div>
        <Button
          className="w-full h-12 font-medium"
          onClick={handleVerify}
          disabled={loading || otpCode.length < 6}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Verifying...
            </>
          ) : (
            "Verify"
          )}
        </Button>
        <p className="text-center text-sm text-muted-foreground mt-4">
          Didn't receive the code?{" "}
          <button onClick={handleResend} className="text-primary font-medium hover:underline">
            Resend
          </button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={UserPlus}
      title="Create your Biomira account"
      subtitle="Keep your lab results and health journey together"
      footer={
        <>
          Already have an account?{" "}
          <Link
            to={"/login" + (safeReturnTo() !== "/" ? "?returnTo=" + encodeURIComponent(safeReturnTo()) : "")}
            className="text-primary font-medium hover:underline"
          >
            Sign in to Biomira
          </Link>
        </>
      }
    >
      <Button
        variant="outline"
        className="w-full h-12 text-sm font-medium mb-3"
        onClick={handleGoogle}
        disabled={!accepted}
      >
        <GoogleIcon className="w-5 h-5 mr-2" />
        Continue with Google
      </Button>
      <Button
        variant="outline"
        className="w-full h-12 text-sm font-medium mb-6"
        onClick={handleApple}
        disabled={!accepted}
      >
        <AppleIcon className="w-5 h-5 mr-2" />
        Continue with Apple
      </Button>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-3 text-muted-foreground">or</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <ProfileFormFields dob={dob} gender={gender} onDob={setDob} onGender={setGender} disabled={loading} />
        <MedicalDisclaimer />
        <label className="flex items-start gap-2.5 rounded-xl border border-border p-3 cursor-pointer">
          <Checkbox checked={accepted} onCheckedChange={(value) => setAccepted(Boolean(value))} className="mt-0.5" />
          <span className="text-xs text-muted-foreground leading-relaxed">
            {t("terms.agree")}{" "}
            <a href="/terms" target="_blank" rel="noreferrer" className="text-primary font-medium hover:underline">
              {t("terms.view")}
            </a>{" · "}
            <a href="/privacy" target="_blank" rel="noreferrer" className="text-primary font-medium hover:underline">
              {lang === "ar" ? "سياسة الخصوصية" : "Privacy Policy"}
            </a>
          </span>
        </label>
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading || !accepted}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Creating account...
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}