"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
  const [success, setSuccess] = useState("");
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
    setSuccess("");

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
      setSuccess("Profile updated successfully");
      setUser(prev => ({ ...prev, fullName: formData.fullName, email: formData.email, username: formData.username }));
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!validatePassword()) return;
    setIsSubmitting(true);
    setSuccess("");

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
      setSuccess("Password updated successfully");
      setFormData(prev => ({ ...prev, currentPassword: "", newPassword: "", confirmPassword: "" }));
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBusinessSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSuccess("");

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
      setSuccess("Business settings updated successfully");
      setBusiness(data.business);
    } catch (err) {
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
      alert("Logout failed");
    }
  };

  if (isLoading) {
    return <div className={styles.loading}>Loading settings...</div>;
  }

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
          <button
            className={`${styles.tab} ${activeTab === "profile" ? styles.active : ""}`}
            onClick={() => setActiveTab("profile")}
          >
            Profile
          </button>
          <button
            className={`${styles.tab} ${activeTab === "password" ? styles.active : ""}`}
            onClick={() => setActiveTab("password")}
          >
            Password
          </button>
          <button
            className={`${styles.tab} ${activeTab === "business" ? styles.active : ""}`}
            onClick={() => setActiveTab("business")}
          >
            Business
          </button>
        </nav>

        <div className={styles.tabContent}>
          {activeTab === "profile" && (
            <form onSubmit={handleProfileSubmit} className={styles.form} noValidate>
              <div className={styles.section}>
                <h2>Profile Information</h2>
                {errors.form && <div className={styles.error}>{errors.form}</div>}
                {success && <div className={styles.success}>{success}</div>}

                <div className={styles.field}>
                  <label htmlFor="fullName" className={styles.label}>Full Name</label>
                  <input
                    type="text"
                    id="fullName"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    className={`${styles.input} ${errors.fullName ? styles.inputError : ""}`}
                    disabled={isSubmitting}
                    required
                  />
                  {errors.fullName && <span className={styles.fieldError}>{errors.fullName}</span>}
                </div>

                <div className={styles.field}>
                  <label htmlFor="email" className={styles.label}>Email Address</label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className={`${styles.input} ${errors.email ? styles.inputError : ""}`}
                    disabled={isSubmitting}
                    required
                  />
                  {errors.email && <span className={styles.fieldError}>{errors.email}</span>}
                </div>

                <div className={styles.field}>
                  <label htmlFor="username" className={styles.label}>Username</label>
                  <input
                    type="text"
                    id="username"
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    className={`${styles.input} ${errors.username ? styles.inputError : ""}`}
                    disabled={isSubmitting}
                    required
                  />
                  {errors.username && <span className={styles.fieldError}>{errors.username}</span>}
                </div>

                <div className={styles.field}>
                  <label htmlFor="role" className={styles.label}>Role</label>
                  <input
                    type="text"
                    id="role"
                    value={user?.role || "admin"}
                    className={`${styles.input} ${styles.disabledInput}`}
                    readOnly
                  />
                </div>
              </div>

              <button type="submit" className={styles.saveBtn} disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Save Changes"}
              </button>
            </form>
          )}

          {activeTab === "password" && (
            <form onSubmit={handlePasswordSubmit} className={styles.form} noValidate>
              <div className={styles.section}>
                <h2>Change Password</h2>
                {errors.form && <div className={styles.error}>{errors.form}</div>}
                {success && <div className={styles.success}>{success}</div>}

                <div className={styles.field}>
                  <label htmlFor="currentPassword" className={styles.label}>Current Password</label>
                  <input
                    type="password"
                    id="currentPassword"
                    name="currentPassword"
                    value={formData.currentPassword}
                    onChange={handleChange}
                    className={`${styles.input} ${errors.currentPassword ? styles.inputError : ""}`}
                    disabled={isSubmitting}
                    required
                    autoComplete="current-password"
                  />
                  {errors.currentPassword && <span className={styles.fieldError}>{errors.currentPassword}</span>}
                </div>

                <div className={styles.field}>
                  <label htmlFor="newPassword" className={styles.label}>New Password</label>
                  <input
                    type="password"
                    id="newPassword"
                    name="newPassword"
                    value={formData.newPassword}
                    onChange={handleChange}
                    className={`${styles.input} ${errors.newPassword ? styles.inputError : ""}`}
                    disabled={isSubmitting}
                    required
                    autoComplete="new-password"
                  />
                  {errors.newPassword && <span className={styles.fieldError}>{errors.newPassword}</span>}
                </div>

                <div className={styles.field}>
                  <label htmlFor="confirmPassword" className={styles.label}>Confirm New Password</label>
                  <input
                    type="password"
                    id="confirmPassword"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className={`${styles.input} ${errors.confirmPassword ? styles.inputError : ""}`}
                    disabled={isSubmitting}
                    required
                    autoComplete="new-password"
                  />
                  {errors.confirmPassword && <span className={styles.fieldError}>{errors.confirmPassword}</span>}
                </div>

                <div className={styles.requirements}>
                  <strong>Password requirements:</strong>
                  <ul>
                    <li>At least 8 characters</li>
                    <li>One uppercase letter</li>
                    <li>One lowercase letter</li>
                    <li>One number</li>
                  </ul>
                </div>
              </div>

              <button type="submit" className={styles.saveBtn} disabled={isSubmitting}>
                {isSubmitting ? "Updating..." : "Update Password"}
              </button>
            </form>
           )}

          {activeTab === "business" && (
            <form onSubmit={handleBusinessSubmit} className={styles.form} noValidate>
              <div className={styles.section}>
                <h2>Business Information</h2>
                <p className={styles.sectionDescription}>This information will appear on invoices and reports.</p>
                {errors.form && <div className={styles.error}>{errors.form}</div>}
                {success && <div className={styles.success}>{success}</div>}

                <div className={styles.field}>
                  <label htmlFor="businessName" className={styles.label}>Business Name <span className={styles.required}>*</span></label>
                  <input
                    type="text"
                    id="businessName"
                    name="businessName"
                    value={formData.businessName}
                    onChange={handleChange}
                    className={`${styles.input} ${errors.businessName ? styles.inputError : ""}`}
                    disabled={isSubmitting}
                    required
                  />
                  {errors.businessName && <span className={styles.fieldError}>{errors.businessName}</span>}
                </div>

                <div className={styles.field}>
                  <label htmlFor="businessAddress" className={styles.label}>Address</label>
                  <textarea
                    id="businessAddress"
                    name="businessAddress"
                    value={formData.businessAddress}
                    onChange={handleChange}
                    className={`${styles.input} ${styles.textarea}`}
                    disabled={isSubmitting}
                    rows={3}
                    placeholder="Complete business address"
                  />
                </div>

                <div className={styles.formRow}>
                  <div className={styles.field}>
                    <label htmlFor="businessPhone" className={styles.label}>Phone</label>
                    <input
                      type="tel"
                      id="businessPhone"
                      name="businessPhone"
                      value={formData.businessPhone}
                      onChange={handleChange}
                      className={styles.input}
                      disabled={isSubmitting}
                    />
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="businessEmail" className={styles.label}>Email</label>
                    <input
                      type="email"
                      id="businessEmail"
                      name="businessEmail"
                      value={formData.businessEmail}
                      onChange={handleChange}
                      className={styles.input}
                      disabled={isSubmitting}
                    />
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor="businessGstin" className={styles.label}>GSTIN</label>
                  <input
                    type="text"
                    id="businessGstin"
                    name="businessGstin"
                    value={formData.businessGstin}
                    onChange={handleChange}
                    className={styles.input}
                    disabled={isSubmitting}
                    placeholder="15-character GSTIN"
                    maxLength={15}
                  />
                </div>

                <div className={styles.formRow}>
                  <div className={styles.field}>
                    <label htmlFor="businessState" className={styles.label}>State <span className={styles.required}>*</span></label>
                    <input
                      type="text"
                      id="businessState"
                      name="businessState"
                      value={formData.businessState}
                      onChange={handleChange}
                      className={`${styles.input} ${errors.businessState ? styles.inputError : ""}`}
                      disabled={isSubmitting}
                      required
                    />
                    {errors.businessState && <span className={styles.fieldError}>{errors.businessState}</span>}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="businessCity" className={styles.label}>City</label>
                    <input
                      type="text"
                      id="businessCity"
                      name="businessCity"
                      value={formData.businessCity}
                      onChange={handleChange}
                      className={styles.input}
                      disabled={isSubmitting}
                    />
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="businessPincode" className={styles.label}>PIN Code</label>
                    <input
                      type="text"
                      id="businessPincode"
                      name="businessPincode"
                      value={formData.businessPincode}
                      onChange={handleChange}
                      className={styles.input}
                      disabled={isSubmitting}
                      maxLength={6}
                    />
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor="logoUrl" className={styles.label}>Logo URL</label>
                  <input
                    type="url"
                    id="logoUrl"
                    name="logoUrl"
                    value={formData.logoUrl}
                    onChange={handleChange}
                    className={styles.input}
                    disabled={isSubmitting}
                    placeholder="https://example.com/logo.png"
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="invoicePrefix" className={styles.label}>Invoice Prefix</label>
                  <div className={styles.discountRow}>
                    <input
                      type="text"
                      id="invoicePrefix"
                      name="invoicePrefix"
                      value={formData.invoicePrefix}
                      onChange={handleChange}
                      className={styles.input}
                      disabled={isSubmitting}
                      maxLength={10}
                    />
                    <span className={styles.prefixPreview}>Invoice format: {formData.invoicePrefix}-2026-001</span>
                  </div>
                </div>
              </div>

              <button type="submit" className={styles.saveBtn} disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Save Business Settings"}
              </button>
            </form>
          )}

          <div className={styles.dangerZone}>
            <h3>Danger Zone</h3>
            <p>Once you delete your account, there is no going back. Please be certain.</p>
            <button
              type="button"
              className={styles.deleteBtn}
              onClick={() => {
                if (confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
                  alert("Account deletion not implemented yet");
                }
              }}
            >
              Delete Account
            </button>
          </div>

          <div className={styles.logoutSection}>
            <button className={styles.logoutBtn} onClick={handleLogout}>
              Log Out
            </button>
            <p className={styles.logoutHint}>Sign out of your account</p>
          </div>
        </div>
      </div>
    </div>
  );
}