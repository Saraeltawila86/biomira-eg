import { User } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

/** First letter of the signed-in member's name (or email), shown as a round badge. */
export function userInitial(user) {
  const source = String(user?.full_name || "").trim() || String(user?.email || "").trim();
  const first = Array.from(source)[0];
  return first ? first.toLocaleUpperCase() : "";
}

export default function UserAvatar({ className = "", onClick }) {
  const { user } = useAuth();
  const letter = userInitial(user);
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      aria-label={user?.full_name || user?.email || "Account"}
      className={`w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs font-bold ${className}`}
    >
      {letter || <User className="w-4 h-4" />}
    </Tag>
  );
}
