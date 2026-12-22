import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  X
} from 'lucide-react';
import {
  DEFAULT_DEPARTMENT_PASSWORD,
  Factory,
  Location,
  User
} from '../types';
import { saveDepartmentPassword } from '../utils/departmentPasswords';
import TrademarkStamp from './TrademarkStamp';

interface ChangePasswordModalProps {
  user: User;
  isMandatory: boolean;
  onPasswordChanged: (newPassword: string) => void;
  onLogout: () => void;
  onClose?: () => void;
}

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  user,
  isMandatory,
  onPasswordChanged,
  onLogout,
  onClose
}) => {
  const [confirmedDepartment, setConfirmedDepartment] = useState(!isMandatory);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const expectedOldPassword = user.activePassword || DEFAULT_DEPARTMENT_PASSWORD;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!confirmedDepartment) {
      setError(
        'Please confirm that this is your own department first, or click Logout to sign in to your department.'
      );
      return;
    }

    if (oldPassword !== expectedOldPassword) {
      setError('Old Password is incorrect. Please enter your current department password.');
      return;
    }

    const trimmedNew = newPassword.trim();
    if (trimmedNew.length < 4) {
      setError('New Password must be at least 4 characters long.');
      return;
    }

    if (trimmedNew.length > 64) {
      setError('New Password must be 64 characters or fewer.');
      return;
    }

    if (trimmedNew === DEFAULT_DEPARTMENT_PASSWORD) {
      setError('New Password cannot be the default password (123). Please choose a unique password.');
      return;
    }

    if (trimmedNew === expectedOldPassword) {
      setError('New Password must be different from your Old Password.');
      return;
    }

    if (trimmedNew !== confirmPassword.trim()) {
      setError('New Password and Confirm Password do not match.');
      return;
    }

    if (user.location === 'ALL' || user.factory === 'ALL') {
      setError('Invalid department context.');
      return;
    }

    setIsSaving(true);
    try {
      await saveDepartmentPassword(
        user.location as Location,
        user.factory as Factory,
        user.department,
        trimmedNew,
        `${user.department} Portal User`,
        false
      );
      onPasswordChanged(trimmedNew);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save your new password. Please check your internet connection and try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/85 backdrop-blur-sm flex items-center justify-center p-4 z-[300]">
      <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden max-h-[94vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-slate-900 px-6 py-5 text-white flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0 mt-0.5">
              <KeyRound className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">
                {isMandatory ? 'Change Default Department Password' : 'Change Department Password'}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {user.location} <span aria-hidden="true" className="text-slate-500">·</span>{' '}
                {user.factory} <span aria-hidden="true" className="text-slate-500">·</span>{' '}
                <span className="text-blue-300 font-bold">{user.department}</span>
              </p>
            </div>
          </div>

          {!isMandatory && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 space-y-5">
          {/* Bilingual Department Verification Box (English + Urdu) */}
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-amber-950 uppercase tracking-wide">
                  Department Confirmation Required / ڈیپارٹمنٹ کی تصدیق ضروری ہے
                </p>
                <p className="text-xs text-amber-950 leading-relaxed">
                  Is <span className="font-extrabold underline">{user.department}</span> (
                  <span className="font-semibold">
                    {user.location} · {user.factory}
                  </span>
                  ) your own department that you want to access, or is it another department? If
                  this is your department, confirm below and change the password. Otherwise, log out
                  and sign in with your own department.
                </p>
              </div>
            </div>

            <div
              dir="rtl"
              className="bg-white/80 border border-amber-200 rounded-lg px-4 py-3 text-right"
            >
              <p className="text-sm font-semibold text-slate-900 font-['Noto_Nastaliq_Urdu','Noto_Naskh_Arabic',sans-serif] leading-[2.35]">
                براہ کرم تصدیق کریں: کیا{' '}
                <span className="font-bold text-blue-800 font-sans" dir="ltr">
                  {user.department}
                </span>{' '}
                ({user.location}) واقعی آپ کا اپنا ڈیپارٹمنٹ ہے جس تک آپ رسائی حاصل کرنا چاہتے ہیں
                یا کسی اور کا؟ اگر یہ آپ کا اپنا ڈیپارٹمنٹ ہے تو نیچے تصدیق کر کے اپنا پاس ورڈ
                تبدیل کریں، ورنہ لاگ آؤٹ کر کے اپنے متعلقہ ڈیپارٹمنٹ سے لاگ ان کریں۔
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmedDepartment(true);
                  setError('');
                }}
                className={`px-3.5 py-2.5 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  confirmedDepartment
                    ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                    : 'bg-white border-amber-300 text-slate-800 hover:border-emerald-500 hover:bg-emerald-50'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Yes, My Department / جی ہاں</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="px-3.5 py-2.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-bold transition-colors flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>No, Switch Dept (Logout)</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Password Update Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div
              className={`space-y-4 transition-opacity ${
                confirmedDepartment ? 'opacity-100' : 'opacity-50 pointer-events-none select-none'
              }`}
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Old Password {isMandatory && <span className="text-slate-400 font-normal">(Default: 123)</span>}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showOld ? 'text' : 'password'}
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    disabled={!confirmedDepartment || isSaving}
                    required
                    maxLength={64}
                    placeholder={isMandatory ? 'Enter 123' : 'Enter current password'}
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:bg-white outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOld((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    tabIndex={-1}
                    aria-label={showOld ? 'Hide old password' : 'Show old password'}
                  >
                    {showOld ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  New Password <span className="text-slate-400 font-normal">(Minimum 4 characters)</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showNew ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={!confirmedDepartment || isSaving}
                    required
                    minLength={4}
                    maxLength={64}
                    placeholder="Create a unique password for your department"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:bg-white outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    tabIndex={-1}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={!confirmedDepartment || isSaving}
                    required
                    minLength={4}
                    maxLength={64}
                    placeholder="Re-enter your new password"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:bg-white outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    tabIndex={-1}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {!confirmedDepartment && (
              <p className="text-[11px] font-semibold text-amber-800 text-center">
                Click <strong>"Yes, My Department / جی ہاں"</strong> above to unlock password fields.
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="submit"
                disabled={!confirmedDepartment || isSaving}
                className="flex-1 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold uppercase tracking-wider py-3.5 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/25 border-t-white rounded-full animate-spin" />
                    <span>Saving Unique Password...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Save New Password & Continue</span>
                  </>
                )}
              </button>

              {!isMandatory && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSaving}
                  className="px-5 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider rounded-lg transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="bg-blue-50 border border-blue-200 rounded-lg px-3.5 py-2.5 text-[11px] text-blue-950 leading-relaxed text-center">
            <strong className="font-extrabold">Section Heads:</strong> Please share your updated departmental password with your team so they can log in to the Dashboard, submit Kaizens, and view their progress and awards.
          </div>

          <p className="text-[11px] text-slate-500 text-center leading-relaxed">
            Your new password is private to <strong>{user.department}</strong> and securely synced for future logins. Contact Lean &amp; Transformation Department (Super Admin) if you ever need a reset.
          </p>

          <div className="pt-2 border-t border-slate-100">
            <TrademarkStamp />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChangePasswordModal;
