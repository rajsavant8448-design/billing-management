"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Textarea, Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui";
import { toast } from "@/components/ui";
import styles from "./page.module.css";

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("profile");
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    username: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
    businessName: "",
    businessAddress: "",
    businessPhone: "",
    businessEmail: "",
    businessGstin: "",
    businessState: "",
    businessCity: "",
    businessPincode: "",
    logoUrl: "",
    invoicePrefix: "INV",
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [business, setBusiness] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const [userRes, businessRes] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/business"),
        ]);

        if (userRes.ok) {
          const data = await userRes.json();
          setUser(data.user);
          setFormData(prev => ({
            ...prev,
            fullName: data.user.fullName || "",
            email: data.user.email || "",
            username: data.user.username || "",
          }));
        } else {
          router.push("/login");
        }

        if (businessRes.ok) {
          const data = await businessRes.json();
          if (data.business) {
            setBusiness(data.business);
            setFormData(prev => ({
              ...prev,
              businessName: data.business.businessName || "",
              businessAddress: data.business.businessAddress || "",
              businessPhone: data.business.businessPhone || "",
              businessEmail: data.business.businessEmail || "",
              businessGstin: data.business.businessGstin || "",
              businessState: data.business.businessState || "",
              businessCity: data.business.businessCity || "",
              businessPincode: data.business.businessPincode || "",
              logoUrl: data.business.logoUrl || "",
              invoicePrefix: data.business.invoicePrefix || "INV",
            }));
          }
        }
      } catch {
        router.push("/login");
      } finally {
        setIsLoading(false);
      }
    };
    fetchUser();
  }, [router]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: "" }));
  };

  const validateProfile = () => {
    const newErrors = {};
    if (!formData.fullName.trim()) newErrors.fullName = "Full name is required";
    if (!formData.email.trim()) newErrors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = "Invalid email format";
    if (!formData.username.trim()) newErrors.username = "Username is required";
    else if (formData.username.length < 3) newErrors.username = "Username must be at least 3 characters";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validatePassword = () => {
    const newErrors = {};
    if (!formData.currentPassword) newErrors.currentPassword = "Current password is required";
    if (!formData.newPassword) newErrors.newPassword = "New password is required";
    else if (formData.newPassword.length < 8) newErrors.newPassword = "Password must be at least 8 characters";
    else if (!/[A-Z]/.test(formData.newPassword)) newErrors.newPassword = "Password must contain an uppercase letter";
    else if (!/[a-z]/.test(formData.newPassword)) newErrors.newPassword = "Password must contain a lowercase letter";
    else if (!/[0-9]/.test(formData.newPassword)) newErrors.newPassword = "Password must contain a number";
    if (formData.newPassword !== formData.confirmPassword) newErrors.confirmPassword = "Passwords do not match";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!validateProfile()) return;
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.fullName,
          email: formData.email,
          username: formData.username,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update profile");
      toast.success("Profile updated successfully");
      setUser(prev => ({ ...prev, fullName: formData.fullName, email: formData.email, username: formData.username }));
    } catch (err) {
      toast.error(err.message);
      setErrors({ form: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!validatePassword()) return;
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/users/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: formData.currentPassword,
          newPassword: formData.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update password");
      toast.success("Password updated successfully");
      setFormData(prev => ({ ...prev, currentPassword: "", newPassword: "", confirmPassword: "" }));
    } catch (err) {
      toast.error(err.message);
      setErrors({ form: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBusinessSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/business", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: formData.businessName,
          businessAddress: formData.businessAddress,
          businessPhone: formData.businessPhone,
          businessEmail: formData.businessEmail,
          businessGstin: formData.businessGstin,
          businessState: formData.businessState,
          businessCity: formData.businessCity,
          businessPincode: formData.businessPincode,
          logoUrl: formData.logoUrl,
          invoicePrefix: formData.invoicePrefix,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update business settings");
      toast.success("Business settings updated successfully");
      setBusiness(data.business);
    } catch (err) {
      toast.error(err.message);
      setErrors({ form: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Logout failed");
    }
  };

  if (isLoading) {
    return <div className={styles.loading}>Loading settings...</div>;
  }

  const tabs = [
    { value: "profile", label: "Profile", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg> },
    { value: "password", label: "Password", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg> },
    { value: "business", label: "Business", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg> },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Settings</h1>
          <p>Manage your account and preferences</p>
        </div>
      </div>

      <div className={styles.settingsContainer}>
        <nav className={styles.tabNav} aria-label="Settings tabs">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              className={`${styles.tab} ${activeTab === tab.value ? styles.active : ""}`}
              onClick={() => setActiveTab(tab.value)}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className={styles.tabContent}>
          {activeTab === "profile" && (
            <form onSubmit={handleProfileSubmit} className={styles.form} noValidate>
              <Card>
                <CardHeader>
                  <CardTitle>Profile Information</CardTitle>
                </CardHeader>
                <CardContent>
                  <Input
                    label="Full Name"
                    id="fullName"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    error={errors.fullName}
                    required
                    disabled={isSubmitting}
                    fullWidth
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    error={errors.email}
                    required
                    disabled={isSubmitting}
                    fullWidth
                  />
                  <Input
                    label="Username"
                    id="username"
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    error={errors.username}
                    required
                    disabled={isSubmitting}
                    fullWidth
                  />
                  <Input
                    label="Role"
                    id="role"
                    value={user?.role || "admin"}
                    readOnly
                    disabled
                    fullWidth
                  />
                </CardContent>
                <CardFooter>
                  <Button type="submit" variant="primary" loading={isSubmitting} disabled={isSubmitting}>
                    {isSubmitting ? "Saving..." : "Save Changes"}
                  </Button>
                </CardFooter>
              </Card>
            </form>
          )}

          {activeTab === "password" && (
            <form onSubmit={handlePasswordSubmit} className={styles.form} noValidate>
              <Card>
                <CardHeader>
                  <CardTitle>Change Password</CardTitle>
                </CardHeader>
                <CardContent>
                  <Input
                    label="Current Password"
                    type="password"
                    id="currentPassword"
                    name="currentPassword"
                    value={formData.currentPassword}
                    onChange={handleChange}
                    error={errors.currentPassword}
                    required
                    disabled={isSubmitting}
                    autoComplete="current-password"
                    fullWidth
                  />
                  <Input
                    label="New Password"
                    type="password"
                    id="newPassword"
                    name="newPassword"
                    value={formData.newPassword}
                    onChange={handleChange}
                    error={errors.newPassword}
                    required
                    disabled={isSubmitting}
                    autoComplete="new-password"
                    fullWidth
                  />
                  <Input
                    label="Confirm New Password"
                    type="password"
                    id="confirmPassword"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    error={errors.confirmPassword}
                    required
                    disabled={isSubmitting}
                    autoComplete="new-password"
                    fullWidth
                  />
                  <div className={styles.requirements}>
                    <strong>Password requirements:</strong>
                    <ul>
                      <li>At least 8 characters</li>
                      <li>One uppercase letter</li>
                      <li>One lowercase letter</li>
                      <li>One number</li>
                    </ul>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button type="submit" variant="primary" loading={isSubmitting} disabled={isSubmitting}>
                    {isSubmitting ? "Updating..." : "Update Password"}
                  </Button>
                </CardFooter>
              </Card>
            </form>
          )}

          {activeTab === "business" && (
            <form onSubmit={handleBusinessSubmit} className={styles.form} noValidate>
              <Card>
                <CardHeader>
                  <CardTitle>Business Information</CardTitle>
                  <p className={styles.sectionDescription}>This information will appear on invoices and reports.</p>
                </CardHeader>
                <CardContent>
                  <Input
                    label="Business Name"
                    id="businessName"
                    name="businessName"
                    value={formData.businessName}
                    onChange={handleChange}
                    error={errors.businessName}
                    required
                    disabled={isSubmitting}
                    fullWidth
                  />
                  <Textarea
                    label="Address"
                    id="businessAddress"
                    name="businessAddress"
                    value={formData.businessAddress}
                    onChange={handleChange}
                    disabled={isSubmitting}
                    rows={3}
                    placeholder="Complete business address"
                    fullWidth
                  />
                  <div className={styles.formRow}>
                    <Input
                      label="Phone"
                      type="tel"
                      id="businessPhone"
                      name="businessPhone"
                      value={formData.businessPhone}
                      onChange={handleChange}
                      disabled={isSubmitting}
                      fullWidth
                    />
                    <Input
                      label="Email"
                      type="email"
                      id="businessEmail"
                      name="businessEmail"
                      value={formData.businessEmail}
                      onChange={handleChange}
                      disabled={isSubmitting}
                      fullWidth
                    />
                  </div>
                  <Input
                    label="GSTIN"
                    id="businessGstin"
                    name="businessGstin"
                    value={formData.businessGstin}
                    onChange={handleChange}
                    disabled={isSubmitting}
                    placeholder="15-character GSTIN"
                    maxLength={15}
                    fullWidth
                  />
                  <div className={styles.formRow}>
                    <Input
                      label="State"
                      id="businessState"
                      name="businessState"
                      value={formData.businessState}
                      onChange={handleChange}
                      error={errors.businessState}
                      required
                      disabled={isSubmitting}
                      fullWidth
                    />
                    <Input
                      label="City"
                      id="businessCity"
                      name="businessCity"
                      value={formData.businessCity}
                      onChange={handleChange}
                      disabled={isSubmitting}
                      fullWidth
                    />
                    <Input
                      label="PIN Code"
                      id="businessPincode"
                      name="businessPincode"
                      value={formData.businessPincode}
                      onChange={handleChange}
                      disabled={isSubmitting}
                      maxLength={6}
                      fullWidth
                    />
                  </div>
                  <Input
                    label="Logo URL"
                    type="url"
                    id="logoUrl"
                    name="logoUrl"
                    value={formData.logoUrl}
                    onChange={handleChange}
                    disabled={isSubmitting}
                    placeholder="https://example.com/logo.png"
                    fullWidth
                  />
                  <Input
                    label="Invoice Prefix"
                    id="invoicePrefix"
                    name="invoicePrefix"
                    value={formData.invoicePrefix}
                    onChange={handleChange}
                    disabled={isSubmitting}
                    maxLength={10}
                    fullWidth
                  />
                  <p className={styles.prefixPreview}>Invoice format: {formData.invoicePrefix}-2026-001</p>
                </CardContent>
                <CardFooter>
                  <Button type="submit" variant="primary" loading={isSubmitting} disabled={isSubmitting}>
                    {isSubmitting ? "Saving..." : "Save Business Settings"}
                  </Button>
                </CardFooter>
              </Card>
            </form>
          )}

          <Card className={styles.dangerCard}>
            <CardHeader>
              <CardTitle>Danger Zone</CardTitle>
            </CardHeader>
            <CardContent>
              <p>Once you delete your account, there is no going back. Please be certain.</p>
            </CardContent>
            <CardFooter>
              <Button variant="error" onClick={() => {
                if (confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
                  toast.error("Account deletion not implemented yet");
                }
              }}>
                Delete Account
              </Button>
            </CardFooter>
          </Card>

          <Card className={styles.logoutCard}>
            <CardHeader>
              <CardTitle>Sign Out</CardTitle>
            </CardHeader>
            <CardContent>
              <p className={styles.logoutHint}>Sign out of your account</p>
            </CardContent>
            <CardFooter>
              <Button variant="ghost" onClick={handleLogout}>
                Log Out
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}