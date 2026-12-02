import { useEffect, useState } from "react";
import { AlertBanner, LoadingSpinner, PageHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { authService, farmerService } from "../services/api";
import { extractApiError, FARMER_CATEGORIES } from "../utils/formatters";

export default function ProfilePage() {
  const { user, isFarmer, refreshUser } = useAuth();
  const [profile, setProfile] = useState({
    full_name: user?.full_name || "",
    phone: "",
    address: "",
    state: "",
    district: "",
    total_land_acres: "0.00",
    farmer_category: "small",
    primary_crops: "",
  });
  const [passwords, setPasswords] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [loading, setLoading] = useState(isFarmer);
  const [saving, setSaving] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!isFarmer) return;
    farmerService
      .getProfile()
      .then((res) =>
        setProfile({
          full_name: res.full_name || "",
          phone: res.phone || "",
          address: res.address || "",
          state: res.state || "",
          district: res.district || "",
          total_land_acres: res.total_land_acres ?? "0.00",
          farmer_category: res.farmer_category || "small",
          primary_crops: res.primary_crops || "",
        })
      )
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [isFarmer]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      if (isFarmer) {
        await farmerService.updateProfile(profile);
      } else {
        await authService.me(); // Admin updates via auth/me
      }
      await refreshUser();
      setSuccess("Profile saved successfully.");
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPw(true);
    setError("");
    setSuccess("");
    try {
      await authService.changePassword(passwords);
      setPasswords({ current_password: "", new_password: "", confirm_password: "" });
      setSuccess("Password updated successfully.");
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSavingPw(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading profile..." />;

  return (
    <div>
      <PageHeader
        title="Account & Profile"
        subtitle="Manage your personal details, landholding information, and account security."
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess("")} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            {isFarmer ? "Farmer Profile & Landholding Details" : "Administrator Account"}
          </h2>
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Full Name
              </label>
              <input
                required
                disabled={!isFarmer}
                value={profile.full_name}
                onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <input
                disabled
                value={user?.email || ""}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
              />
            </div>

            {isFarmer && (
              <>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Phone Number
                  </label>
                  <input
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Farmer Category
                  </label>
                  <select
                    value={profile.farmer_category}
                    onChange={(e) =>
                      setProfile({ ...profile, farmer_category: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {FARMER_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    State
                  </label>
                  <input
                    value={profile.state}
                    onChange={(e) => setProfile({ ...profile, state: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    District
                  </label>
                  <input
                    value={profile.district}
                    onChange={(e) => setProfile({ ...profile, district: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Total Landholding (Acres)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={profile.total_land_acres}
                    onChange={(e) =>
                      setProfile({ ...profile, total_land_acres: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Primary Crops
                  </label>
                  <input
                    value={profile.primary_crops}
                    onChange={(e) =>
                      setProfile({ ...profile, primary_crops: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Address
                  </label>
                  <textarea
                    rows={2}
                    value={profile.address}
                    onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {saving ? "Saving..." : "Save Profile"}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Change Password
          </h2>
          <form onSubmit={handleChangePassword} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Current Password
              </label>
              <input
                type="password"
                required
                value={passwords.current_password}
                onChange={(e) =>
                  setPasswords({ ...passwords, current_password: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={4}
                value={passwords.new_password}
                onChange={(e) =>
                  setPasswords({ ...passwords, new_password: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={4}
                value={passwords.confirm_password}
                onChange={(e) =>
                  setPasswords({ ...passwords, confirm_password: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingPw}
              className="w-full rounded-lg border border-slate-300 bg-slate-900 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingPw ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
