import { useEffect } from "react";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { useSession } from "./SessionContext";

/**
 * Voluntary password change, opened from any app's profile menu.
 * Rendered as a fixed overlay so it works inside every app's own styling.
 */
export function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { updateAccessToken } = useSession();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 px-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
        className="w-full max-w-sm bg-white rounded-xl shadow-lg border border-[#e5e7eb] p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1">
          <h2 id="change-password-title" className="text-base font-bold text-[#111827]">Change password</h2>
          <p className="text-sm text-[#6b7280]">You'll stay signed in here; other devices will be signed out.</p>
        </div>
        <ChangePasswordForm
          onCancel={onClose}
          onChanged={(token) => {
            updateAccessToken(token);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
