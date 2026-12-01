import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  getIdTokenResult,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  Compass,
  CreditCard,
  Download,
  Gamepad2,
  Grid2X2,
  Heart,
  Menu,
  MonitorPlay,
  MoreHorizontal,
  MessageCircle,
  Plus,
  Send,
  Trash2,
  UserRound,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { adminEmail, firebaseAuth, firebaseStorage } from "./firebase";

type AppItem = {
  id: string;
  name: string;
  maker: string;
  category: string;
  price: number;
  rating: string;
  reviews: string;
  size: string;
  icon: string;
  iconColor: string;
  art: string;
  description: string;
  packageName?: string;
  badge?: string;
  tags: string[];
  publisherEmail?: string;
  published: boolean;
};

type AccountRole = "admin" | "member" | "publisher";
type Review = {
  id: string;
  appId: string;
  authorEmail: string;
  rating: number;
  comment: string;
  publisherReply?: string;
  verifiedPurchase: boolean;
};

const roleLabels: Record<AccountRole, string> = {
  admin: "Admin publisher",
  member: "Regular user",
  publisher: "Publisher",
};

function getAccountRole(user: User, claims: Record<string, unknown>): AccountRole {
  const role = claims.role;
  if (
    role === "admin" &&
    user.emailVerified &&
    user.email?.toLowerCase() === adminEmail
  ) {
    return "admin";
  }
  return role === "publisher" ? "publisher" : "member";
}

function getUserName(user: User): string {
  return user.displayName?.trim() ?? "";
}

function getUserAvatar(user: User): string {
  return user.photoURL?.trim() ?? "";
}

const categories = ["For you", "Apps", "Games", "Productivity", "Lifestyle", "Education"];
const formatPrice = (price: number) => `$${price.toFixed(2)}`;

const demoApps: AppItem[] = [
  {
    id: "morrow",
    name: "Morrow",
    maker: "Kindred Studio",
    category: "Lifestyle",
    price: 4.99,
    rating: "4.9",
    reviews: "284",
    size: "18 MB",
    icon: "m",
    iconColor: "icon-morrow",
    art: "art-morrow",
    description: "A quiet daily planner for slowing down, making space, and keeping what matters close.",
    badge: "EDITOR'S PICK",
    tags: ["Mindful planning", "Offline ready", "No ads"],
    published: true,
  },
  {
    id: "folio",
    name: "Folio",
    maker: "Fieldwork",
    category: "Productivity",
    price: 6.49,
    rating: "4.8",
    reviews: "192",
    size: "24 MB",
    icon: "f",
    iconColor: "icon-folio",
    art: "art-folio",
    description: "Collect your notes, links, and passing ideas in one calm, beautifully simple workspace.",
    badge: "POPULAR",
    tags: ["Notes", "Cloud sync", "Quick capture"],
    published: true,
  },
  {
    id: "small-worlds",
    name: "Small Worlds",
    maker: "Pollen Games",
    category: "Games",
    price: 3.99,
    rating: "4.7",
    reviews: "326",
    size: "42 MB",
    icon: "w",
    iconColor: "icon-worlds",
    art: "art-worlds",
    description: "Build tiny places, meet gentle characters, and make a pocket-sized world of your own.",
    badge: "NEW",
    tags: ["Creative", "Single player", "Family friendly"],
    published: true,
  },
  {
    id: "tempo",
    name: "Tempo",
    maker: "Soft Signal",
    category: "Productivity",
    price: 2.99,
    rating: "4.6",
    reviews: "118",
    size: "16 MB",
    icon: "t",
    iconColor: "icon-tempo",
    art: "art-tempo",
    description: "A focused timer that adapts to your natural rhythm and leaves room for real breaks.",
    tags: ["Focus timer", "Custom sessions", "Calendar sync"],
    published: true,
  },
  {
    id: "wildnote",
    name: "Wildnote",
    maker: "Outside Society",
    category: "Education",
    price: 5.49,
    rating: "4.8",
    reviews: "207",
    size: "31 MB",
    icon: "n",
    iconColor: "icon-wildnote",
    art: "art-wildnote",
    description: "Identify plants and animals, keep a nature journal, and notice the outdoors more closely.",
    tags: ["Field guide", "Offline maps", "Photo journal"],
    published: true,
  },
  {
    id: "northstar",
    name: "Northstar",
    maker: "Common Hours",
    category: "Lifestyle",
    price: 4.49,
    rating: "4.9",
    reviews: "251",
    size: "21 MB",
    icon: "s",
    iconColor: "icon-northstar",
    art: "art-northstar",
    description: "Set meaningful weekly intentions and turn small, steady steps into lasting routines.",
    tags: ["Habit planning", "Gentle reminders", "Private"],
    published: true,
  },
];

function App() {
  const [activeCategory, setActiveCategory] = useState("For you");
  const [query, setQuery] = useState("");
  const [selectedApp, setSelectedApp] = useState<AppItem | null>(null);
  const [checkoutApp, setCheckoutApp] = useState<AppItem | null>(null);
  const [purchasesByUser, setPurchasesByUser] = useState<Record<string, string[]>>({});
  const [purchasedApp, setPurchasedApp] = useState<AppItem | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("••••  4242");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ id: string; email: string; name: string; avatarUrl: string; role: AccountRole } | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileAvatarUrl, setProfileAvatarUrl] = useState("");
  const [profileAvatarFile, setProfileAvatarFile] = useState<File | null>(null);
  const [profileAvatarPreview, setProfileAvatarPreview] = useState("");
  const [profileError, setProfileError] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authConfirmPassword, setAuthConfirmPassword] = useState("");
  const [authAvatarFile, setAuthAvatarFile] = useState<File | null>(null);
  const [authAvatarPreview, setAuthAvatarPreview] = useState("");
  const [authVerificationPending, setAuthVerificationPending] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authStatusError, setAuthStatusError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [storeApps, setStoreApps] = useState<AppItem[]>(demoApps);
  const [packagesByApp, setPackagesByApp] = useState<Record<string, File>>({});
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [publisherReply, setPublisherReply] = useState("");
  const [managementOpen, setManagementOpen] = useState(false);
  const [appName, setAppName] = useState("");
  const [appCategory, setAppCategory] = useState("Productivity");
  const [appPrice, setAppPrice] = useState("0.99");
  const [appDescription, setAppDescription] = useState("");
  const [appPackage, setAppPackage] = useState<File | null>(null);
  const [managementMessage, setManagementMessage] = useState("");

  useEffect(() => {
    if (!firebaseAuth) return;

    let active = true;
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (user) => {
      if (!active) return;
      try {
        const email = user?.email;
        if (user && email) {
          if (!user.emailVerified) {
            setCurrentUser(null);
            setAuthEmail(email);
            setAuthVerificationPending(true);
            return;
          }
          const { claims } = await getIdTokenResult(user);
          if (!active) return;
          setCurrentUser({
            id: user.uid,
            email,
            name: getUserName(user),
            avatarUrl: getUserAvatar(user),
            role: getAccountRole(user, claims),
          });
          setSignInOpen(false);
          setAuthVerificationPending(false);
        } else {
          setCurrentUser(null);
          setAccountOpen(false);
          setAuthVerificationPending(false);
        }
        setAuthStatusError("");
      } catch (error: unknown) {
        if (active) {
          setAuthStatusError(error instanceof Error ? `Unable to restore your sign-in: ${error.message}` : "Unable to restore your sign-in.");
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  async function setSignedInUser(user: User) {
    const email = user.email;
    if (!email || !user.emailVerified) {
      setCurrentUser(null);
      return;
    }
    const { claims } = await getIdTokenResult(user);
    setCurrentUser({
      id: user.uid,
      email,
      name: getUserName(user),
      avatarUrl: getUserAvatar(user),
      role: getAccountRole(user, claims),
    });
    setAuthVerificationPending(false);
    setSignInOpen(false);
    setAuthStatusError("");
  }

  const ownedApps = currentUser ? purchasesByUser[currentUser.email] ?? [] : [];

  const filteredProducts = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return storeApps.filter((item) => item.published).filter((item) => {
      const matchesCategory =
        activeCategory === "For you" ||
        activeCategory === "Apps" ||
        item.category.toLowerCase() === activeCategory.toLowerCase();
      const matchesSearch =
        !normalized ||
        `${item.name} ${item.maker} ${item.category} ${item.tags.join(" ")}`
          .toLowerCase()
          .includes(normalized);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, query, storeApps]);

  const featured = storeApps.find((item) => item.published);
  const trending = storeApps.filter((item) => item.published && item.id !== featured?.id).slice(0, 3);

  function startCheckout(item: AppItem) {
    setSelectedApp(null);
    if (!currentUser) {
      setLoginError("");
      setSignInOpen(true);
      return;
    }
    if (currentUser.role !== "member") {
      setLoginError("Purchases are available to regular user accounts.");
      setSignInOpen(true);
      return;
    }
    setCheckoutApp(item);
  }

  function completePurchase() {
    if (!checkoutApp || !currentUser || currentUser.role !== "member") return;
    setPurchasesByUser((current) => ({
      ...current,
      [currentUser.email]: [...new Set([...(current[currentUser.email] ?? []), checkoutApp.id])],
    }));
    setPurchasedApp(checkoutApp);
    setCheckoutApp(null);
  }

  function download(item: AppItem) {
    if (!currentUser || currentUser.role !== "member") {
      setLoginError("Sign in as a regular user to access your purchased apps.");
      setSignInOpen(true);
      return;
    }
    if (!ownedApps.includes(item.id)) {
      startCheckout(item);
      return;
    }
    const packageFile = packagesByApp[item.id];
    const downloadFile = packageFile ?? new Blob(
      [`${item.name} is unlocked in this Orbit demo. The app package is not available in this browser session.`],
      { type: "text/plain" },
    );
    const url = URL.createObjectURL(downloadFile);
    const link = document.createElement("a");
    link.href = url;
    link.download = packageFile?.name ?? `${item.name.toLowerCase().replace(/ /g, "-")}-download-info.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!firebaseAuth) {
      setLoginError("Firebase is not configured. Add the Firebase web app settings to .env.local, then restart the app.");
      return;
    }

    if (authMode === "signup") {
      if (!authName.trim()) {
        setLoginError("Enter your name to continue.");
        return;
      }
      if (authPassword !== authConfirmPassword) {
        setLoginError("Passwords do not match.");
        return;
      }
      if (authAvatarFile) {
        if (!authAvatarFile.type.startsWith("image/")) {
          setLoginError("Choose a valid profile photo.");
          return;
        }
        if (authAvatarFile.size > 2 * 1024 * 1024) {
          setLoginError("Profile photos must be smaller than 2 MB.");
          return;
        }
      }
    }

    setAuthBusy(true);
    setLoginError("");
    setAuthNotice("");
    try {
      if (authMode === "signin") {
        const { user } = await signInWithEmailAndPassword(firebaseAuth, authEmail.trim(), authPassword);
        if (!user.emailVerified) {
          setAuthVerificationPending(true);
          setAuthEmail(user.email ?? authEmail.trim());
          setAuthNotice("Verify your email using the link we sent before signing in.");
        } else {
          await setSignedInUser(user);
        }
        return;
      }

      const { user } = await createUserWithEmailAndPassword(firebaseAuth, authEmail.trim(), authPassword);
      await updateProfile(user, { displayName: authName.trim() });
      if (authAvatarFile) {
        try {
          await uploadAuthAvatar(user, authAvatarFile);
        } catch (error: unknown) {
          setLoginError(`Your account was created, but the photo upload failed: ${error instanceof Error ? error.message : "Unknown upload error."}`);
        }
      }
      await sendEmailVerification(user);
      setAuthVerificationPending(true);
      setAuthNotice(`We sent a verification link to ${authEmail.trim()}.`);
      setAuthPassword("");
      setAuthConfirmPassword("");
    } catch (error: unknown) {
      setLoginError(error instanceof Error ? error.message : "Unable to authenticate.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function uploadAuthAvatar(user: User, file: File): Promise<string> {
    if (!firebaseStorage) throw new Error("Firebase Storage is not configured.");
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const avatarRef = ref(firebaseStorage, `avatars/${user.uid}/avatar-${Date.now()}.${extension}`);
    const result = await uploadBytes(avatarRef, file, { contentType: file.type });
    const avatarUrl = await getDownloadURL(result.ref);
    await updateProfile(user, { photoURL: avatarUrl });
    return avatarUrl;
  }

  async function checkEmailVerification() {
    const user = firebaseAuth?.currentUser;
    if (!user) {
      setLoginError("Sign in again to check your email verification.");
      return;
    }
    setAuthBusy(true);
    setLoginError("");
    setAuthNotice("");
    try {
      await reload(user);
      if (!user.emailVerified) {
        setAuthNotice("Your email is not verified yet. Open the link in your inbox, then try again.");
        return;
      }
      await user.getIdToken(true);
      await setSignedInUser(user);
    } catch (error: unknown) {
      setLoginError(error instanceof Error ? error.message : "Unable to check email verification.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function resendVerificationEmail() {
    const user = firebaseAuth?.currentUser;
    if (!user) {
      setLoginError("Sign in again to resend the verification email.");
      return;
    }
    setAuthBusy(true);
    setLoginError("");
    setAuthNotice("");
    try {
      await sendEmailVerification(user);
      setAuthNotice(`A verification link has been sent to ${user.email}.`);
    } catch (error: unknown) {
      setLoginError(error instanceof Error ? error.message : "Unable to resend the verification email.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signInWithGoogle() {
    if (!firebaseAuth) {
      setLoginError("Firebase is not configured. Add the Firebase web app settings to .env.local, then restart the app.");
      return;
    }

    setAuthBusy(true);
    setLoginError("");
    setAuthNotice("");
    try {
      const { user } = await signInWithPopup(firebaseAuth, new GoogleAuthProvider());
      await setSignedInUser(user);
    } catch (error: unknown) {
      setLoginError(error instanceof Error ? error.message : "Unable to sign in with Google.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = profileName.trim();
    if (!currentUser || !name) {
      setProfileError("Enter your name to continue.");
      return;
    }
    if (!firebaseAuth?.currentUser) {
      setProfileError("Firebase is not configured. Please restart the app after configuring it.");
      return;
    }

    setAuthBusy(true);
    setProfileError("");
    try {
      let avatarUrl = profileAvatarUrl;

      if (profileAvatarFile) {
        if (!profileAvatarFile.type.startsWith("image/")) {
          setProfileError("Choose a valid image file.");
          return;
        }
        if (profileAvatarFile.size > 2 * 1024 * 1024) {
          setProfileError("Profile images must be smaller than 2 MB.");
          return;
        }

        avatarUrl = await uploadAuthAvatar(firebaseAuth.currentUser, profileAvatarFile);
      }

      const user = firebaseAuth.currentUser;
      await updateProfile(user, { displayName: name, photoURL: avatarUrl });
      const savedName = getUserName(user) || name;
      const savedAvatarUrl = getUserAvatar(user) || avatarUrl;
      setCurrentUser({ ...currentUser, name: savedName, avatarUrl: savedAvatarUrl });
      setProfileAvatarUrl(savedAvatarUrl);
      setProfileAvatarFile(null);
      setProfileAvatarPreview(savedAvatarUrl);
      setAccountOpen(false);
    } catch (error: unknown) {
      setProfileError(error instanceof Error ? error.message : "Unable to save your profile.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    if (!firebaseAuth) {
      setLoginError("Firebase is not configured; unable to sign out.");
      setSignInOpen(true);
      return;
    }

    try {
      await firebaseSignOut(firebaseAuth);
    } catch (error: unknown) {
      setLoginError(error instanceof Error ? error.message : "Unable to sign out.");
      setSignInOpen(true);
      return;
    }
    setCurrentUser(null);
    setSignInOpen(false);
    setAccountOpen(false);
    setManagementOpen(false);
    setLibraryOpen(false);
  }

  async function useAnotherAccount() {
    try {
      if (firebaseAuth) await firebaseSignOut(firebaseAuth);
    } catch (error: unknown) {
      setLoginError(error instanceof Error ? `Unable to sign out: ${error.message}` : "Unable to sign out.");
      return;
    }
    setAuthVerificationPending(false);
    setAuthMode("signin");
    setLoginError("");
    setAuthNotice("");
  }

  function submitApp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentUser || currentUser.role !== "admin" || !appPackage) return;
    const id = `${appName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-${Date.now()}`;
    const newApp: AppItem = {
      id,
      name: appName.trim(),
      maker: "Orbit Store",
      category: appCategory,
      price: Number(appPrice),
      rating: "New",
      reviews: "0",
      size: `${(appPackage.size / (1024 * 1024)).toFixed(1)} MB`,
      icon: "✦",
      iconColor: "icon-morrow",
      art: "art-morrow",
      description: appDescription.trim(),
      packageName: appPackage.name,
      tags: ["New release"],
      publisherEmail: currentUser.email,
      published: true,
    };
    setStoreApps((items) => [newApp, ...items]);
    setPackagesByApp((packages) => ({ ...packages, [id]: appPackage }));
    setManagementMessage(`${newApp.name} is now published at ${formatPrice(newApp.price)}.`);
    setAppName("");
    setAppDescription("");
    setAppPrice("0.99");
    setAppPackage(null);
  }

  function submitReview(event: FormEvent<HTMLFormElement>, item: AppItem) {
    event.preventDefault();
    if (!currentUser || currentUser.role !== "member" || !ownedApps.includes(item.id)) return;
    const review: Review = {
      id: `${item.id}-${Date.now()}`,
      appId: item.id,
      authorEmail: currentUser.email,
      rating: reviewRating,
      comment: reviewComment.trim(),
      verifiedPurchase: true,
    };
    setReviews((all) => [review, ...all]);
    setReviewComment("");
    setReviewRating(5);
  }

  function submitReply(event: FormEvent<HTMLFormElement>, reviewId: string) {
    event.preventDefault();
    if (!currentUser || currentUser.role !== "publisher" || !publisherReply.trim()) return;
    setReviews((all) => all.map((review) => review.id === reviewId ? { ...review, publisherReply: publisherReply.trim() } : review));
    setPublisherReply("");
  }

  function updateAppStatus(item: AppItem, published: boolean) {
    setStoreApps((all) => all.map((app) => app.id === item.id ? { ...app, published } : app));
  }

  function removeReview(reviewId: string) {
    setReviews((all) => all.filter((review) => review.id !== reviewId));
  }

  function removeApp(appId: string) {
    setStoreApps((all) => all.filter((item) => item.id !== appId));
    setPackagesByApp((packages) => {
      const remaining = { ...packages };
      delete remaining[appId];
      return remaining;
    });
    setReviews((all) => all.filter((review) => review.appId !== appId));
  }

  const handleCategory = (category: string) => {
    setActiveCategory(category);
    setMobileMenuOpen(false);
  };

  const selectedAppReviews = selectedApp ? reviews.filter((review) => review.appId === selectedApp.id) : [];
  const selectedAppRating = selectedAppReviews.length
    ? (selectedAppReviews.reduce((sum, review) => sum + review.rating, 0) / selectedAppReviews.length).toFixed(1)
    : selectedApp?.rating;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="mobile-menu icon-button" aria-label="Open menu" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          <Menu size={20} />
        </button>
        <a className="brand" href="#" onClick={() => handleCategory("For you")} aria-label="Orbit home">
          <span className="brand-mark"><span /></span>
          <span>orbit</span>
        </a>
        <nav className={`top-nav ${mobileMenuOpen ? "nav-open" : ""}`} aria-label="Main navigation">
          <button className={activeCategory === "For you" ? "nav-link active" : "nav-link"} onClick={() => handleCategory("For you")}>Discover</button>
          <button className={activeCategory === "Apps" ? "nav-link active" : "nav-link"} onClick={() => handleCategory("Apps")}>Apps</button>
          <button className={activeCategory === "Games" ? "nav-link active" : "nav-link"} onClick={() => handleCategory("Games")}>Games</button>
        </nav>
        <div className="top-actions">
          <label className="searchbox">
            <Search size={17} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find your next favorite" aria-label="Search apps" />
            <kbd>⌘ K</kbd>
          </label>
          {currentUser ? (
            <div className="account-actions">
              <button className="account-profile-button" onClick={() => {
                setProfileName(currentUser.name);
                setProfileAvatarUrl(currentUser.avatarUrl);
                setProfileAvatarFile(null);
                setProfileAvatarPreview(currentUser.avatarUrl);
                setProfileError("");
                setAccountOpen(true);
              }} aria-label="View account information">
                {currentUser.avatarUrl
                  ? <img className="account-avatar" src={currentUser.avatarUrl} alt="" />
                  : <UserRound size={14} />}
                <span>{currentUser.name || currentUser.email}</span>
              </button>
              {currentUser.role === "admin" && <button className="admin-nav-button" onClick={() => { setManagementMessage(""); setManagementOpen(true); }}><Grid2X2 size={14} /> Admin panel</button>}
              <button className="signout-button" onClick={() => { void signOut(); }}><LogOut size={14} /> Sign out</button>
            </div>
          ) : (
            <button className="signin-button" onClick={() => { setLoginError(""); setSignInOpen(true); }}>Sign in</button>
          )}
        </div>
      </header>

      {authStatusError && <p className="auth-status-error" role="alert">{authStatusError}</p>}

      {managementOpen && currentUser?.role === "admin" ? (
        <main className="admin-page">
          <header className="admin-page-header">
            <div>
              <p className="section-kicker">ORBIT STORE CONTROL</p>
              <h1>Admin publisher panel</h1>
              <p>Manage catalog listings, app availability, and community reviews.</p>
            </div>
            <button className="admin-return-button" onClick={() => setManagementOpen(false)}><ArrowLeft size={15} /> Storefront</button>
          </header>
          <section className="admin-overview" aria-label="Store overview">
            <div><span>Published apps</span><strong>{storeApps.filter((item) => item.published).length}</strong></div>
            <div><span>Unpublished apps</span><strong>{storeApps.filter((item) => !item.published).length}</strong></div>
            <div><span>App packages</span><strong>{Object.keys(packagesByApp).length}</strong></div>
            <div><span>Reviews</span><strong>{reviews.length}</strong></div>
            <div><span>Demo purchases</span><strong>{Object.values(purchasesByUser).reduce((total, appIds) => total + appIds.length, 0)}</strong></div>
          </section>
          <div className="admin-workspace">
            <div className="admin-main-column">
              <form className="app-create-form" onSubmit={submitApp}>
                <strong><Plus size={14} /> Upload an app</strong>
                <label>APP NAME<input value={appName} onChange={(event) => setAppName(event.target.value)} required maxLength={40} /></label>
                <label>APP PACKAGE<input key={appPackage?.name ?? "no-package"} type="file" accept=".apk,.aab,.ipa,.zip" onChange={(event) => setAppPackage(event.target.files?.[0] ?? null)} required /><span className="file-hint">{appPackage ? `${appPackage.name} · ${(appPackage.size / (1024 * 1024)).toFixed(1)} MB` : "APK, AAB, IPA, or ZIP package"}</span></label>
                <div className="form-two-col">
                  <label>CATEGORY
                    <select value={appCategory} onChange={(event) => setAppCategory(event.target.value)}>
                      {["Productivity", "Lifestyle", "Games", "Education", "Finance", "Music & audio"].map((category) => <option key={category}>{category}</option>)}
                    </select>
                  </label>
                  <label>PRICE (USD)<input type="number" min="0" max="999.99" step="0.01" value={appPrice} onChange={(event) => setAppPrice(event.target.value)} required /></label>
                </div>
                <label>DESCRIPTION<textarea value={appDescription} onChange={(event) => setAppDescription(event.target.value)} required maxLength={300} /></label>
                <button className="primary-button" type="submit"><Plus size={14} /> Publish app</button>
                {managementMessage && <p className="management-message" role="status">{managementMessage}</p>}
              </form>
              <section className="admin-listings">
                <div className="admin-section-heading"><h2>Store listings</h2><span>{storeApps.length} apps</span></div>
                {storeApps.map((item) => (
                  <div className="managed-app" key={item.id}>
                    <div className={`app-icon ${item.iconColor}`}>{item.icon}</div>
                    <div className="managed-app-meta"><strong>{item.name} · {formatPrice(item.price)}</strong><span>{item.packageName ?? item.maker} · {item.published ? "Published" : "Unpublished"}</span></div>
                    <button className="manage-action" onClick={() => updateAppStatus(item, !item.published)}>{item.published ? "Unpublish" : "Publish"}</button>
                    <button className="manage-delete" onClick={() => removeApp(item.id)} aria-label={`Remove ${item.name}`}><Trash2 size={14} /></button>
                  </div>
                ))}
                {!storeApps.length && <p className="no-reviews">No apps yet. Upload the first package above.</p>}
              </section>
            </div>
            <aside className="admin-review-queue">
              <div className="admin-section-heading"><h2>Review moderation</h2><span>{reviews.length}</span></div>
              {reviews.map((review) => {
                const reviewedApp = storeApps.find((item) => item.id === review.appId);
                return (
                  <article className="admin-review" key={review.id}>
                    <div><strong>{reviewedApp?.name ?? "Removed app"}</strong><span>{review.authorEmail} · {review.rating}/5</span></div>
                    <p>{review.comment}</p>
                    <button className="manage-delete" onClick={() => removeReview(review.id)} aria-label="Remove review"><Trash2 size={14} /></button>
                  </article>
                );
              })}
              {!reviews.length && <p className="no-reviews">There are no reviews to moderate.</p>}
            </aside>
          </div>
        </main>
      ) : (
      <div className="page-layout">
        <aside className="sidebar">
          <p className="sidebar-label">YOUR SPACE</p>
          <button className={`side-link ${activeCategory === "For you" ? "selected" : ""}`} onClick={() => handleCategory("For you")}><Compass size={18} /> Discover</button>
          <button className={`side-link ${activeCategory === "Apps" ? "selected" : ""}`} onClick={() => handleCategory("Apps")}><Grid2X2 size={18} /> Browse apps</button>
          <button className={`side-link ${activeCategory === "Games" ? "selected" : ""}`} onClick={() => handleCategory("Games")}><Gamepad2 size={18} /> Games</button>
          {(!currentUser || currentUser.role === "member") && (
            <button className="side-link" onClick={() => currentUser ? setLibraryOpen(true) : setSignInOpen(true)}><Heart size={18} /> Your library <span className="side-count">{ownedApps.length || ""}</span></button>
          )}
          {currentUser?.role === "admin" && (
            <button className="side-link" onClick={() => { setManagementMessage(""); setManagementOpen(true); }}><Grid2X2 size={18} /> Publisher tools</button>
          )}
          <div className="sidebar-divider" />
          <p className="sidebar-label">EXPLORE</p>
          {categories.slice(3).map((category) => (
            <button key={category} className={`side-link ${activeCategory === category ? "selected" : ""}`} onClick={() => handleCategory(category)}>
              {category === "Productivity" ? <MonitorPlay size={18} /> : <Sparkles size={18} />}
              {category}
            </button>
          ))}
          <div className="sidebar-note">
            <span className="note-icon"><Sparkles size={15} /></span>
            <strong>Good apps, on purpose.</strong>
            <p>Every pick is human-curated. No noisy rankings, just things worth your time.</p>
            <a href="#about">How we pick <ArrowRight size={13} /></a>
          </div>
          <button className="help-link"><CircleHelp size={17} /> Help & feedback</button>
        </aside>

        <main className="main-content">
          <section className="welcome-row">
            <div>
              <p className="eyebrow"><span className="live-dot" /> A LITTLE LESS SCROLLING, A LOT MORE GOOD</p>
              <h1>Find your next <span>favorite.</span></h1>
              <p className="welcome-copy">A home for thoughtful apps made by people who care.</p>
            </div>
            <div className="welcome-stamp"><span>CURATED</span><strong>for<br />curious<br />people</strong><Sparkles size={17} /></div>
          </section>

          {featured && !query && activeCategory === "For you" && (
            <section className="hero-card">
              <div className="hero-copy">
                <div className="hero-kicker"><span className="kicker-star">✳</span> NEW IN THE ORBIT STORE</div>
                <h2>Meet<br /><em>{featured.name}</em></h2>
                <p>{featured.description}</p>
                <div className="hero-buttons">
                  <button className="primary-button" onClick={() => setSelectedApp(featured)}>View app <ArrowRight size={16} /></button>
                  <span className="price-label">{formatPrice(featured.price)} <span>· one-time</span></span>
                </div>
                <div className="hero-byline"><div className="mini-avatar">{featured.maker.slice(0, 1)}</div><span>Available from <strong>{featured.maker}</strong></span></div>
              </div>
              <div className="hero-art-wrap">
                <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
                <div className="hero-sun" />
                <div className="hero-card-mini">
                  <div className="mini-top"><span>MONDAY, OCT 21</span><MoreHorizontal size={17} /></div>
                  <p className="mini-greeting">Today, gently.</p>
                  <div className="mini-task"><span className="task-check"><Check size={11} /></span><span>Take the long way home</span><span className="task-time">4:30</span></div>
                  <div className="mini-task faded"><span className="task-empty" /><span>Make something just because</span></div>
                  <div className="mini-bottom"><span>3 things, plenty of time.</span><span className="mini-flower">✳</span></div>
                </div>
                <div className="floating-note note-top"><span>✦</span> SPACE TO BREATHE</div>
                <div className="floating-note note-bottom"><span>↗</span> YOUR DAY, YOUR PACE</div>
              </div>
              <div className="hero-count"><span>01</span> / 06</div>
            </section>
          )}

          <section className="category-row" aria-label="Browse categories">
            {categories.map((category) => (
              <button key={category} className={`category-chip ${activeCategory === category ? "chip-active" : ""}`} onClick={() => handleCategory(category)}>
                {category === "For you" && <Sparkles size={14} />}
                {category}{category === "For you" && <span className="chip-dot" />}
              </button>
            ))}
            <button className="category-more" aria-label="More categories"><ChevronDown size={17} /></button>
          </section>

          {activeCategory === "For you" && !query && trending.length > 0 && (
            <section className="editorial-section">
              <div className="section-heading">
                <div><p className="section-kicker">SMALL BUT MIGHTY</p><h2>Worth the little splurge <span>↗</span></h2></div>
                <button className="text-button" onClick={() => handleCategory("Apps")}>See all picks <ArrowRight size={15} /></button>
              </div>
              <div className="feature-grid">
                {trending.map((item, index) => (
                  <ProductCard key={item.id} item={item} index={index} owned={ownedApps.includes(item.id)} onOpen={() => setSelectedApp(item)} onDownload={() => download(item)} />
                ))}
              </div>
            </section>
          )}

          <section className="catalog-section">
            <div className="section-heading catalog-heading">
              <div><p className="section-kicker">{query ? "YOUR SEARCH" : activeCategory === "For you" ? "A FEW MORE GOOD ONES" : "THE COLLECTION"}</p><h2>{query ? `Results for “${query}”` : activeCategory === "For you" ? "Good things, right this way" : `${activeCategory}, thoughtfully picked`}</h2></div>
              <button className="sort-button">For you <ChevronDown size={14} /></button>
            </div>
            {filteredProducts.length ? (
              <div className="catalog-grid">
                {filteredProducts.map((item, index) => (
                  <ProductCard key={item.id} item={item} index={index} owned={ownedApps.includes(item.id)} onOpen={() => setSelectedApp(item)} onDownload={() => download(item)} compact />
                ))}
              </div>
            ) : (
              <div className="empty-state"><span>⌕</span><h3>{storeApps.length ? "No matching apps found." : "The store is waiting for its first app."}</h3><p>{storeApps.length ? "Try another search or choose a different category." : currentUser?.role === "admin" ? "Upload an app package and set its price from the admin panel." : "New apps will appear here once they are added to the store."}</p>{currentUser?.role === "admin" ? <button className="text-button" onClick={() => setManagementOpen(true)}>Open admin panel <ArrowRight size={15} /></button> : storeApps.length > 0 && <button className="text-button" onClick={() => { setQuery(""); handleCategory("For you"); }}>Reset discovery <ArrowRight size={15} /></button>}</div>
            )}
          </section>
          <footer className="page-footer" id="about"><span>Orbit <span className="footer-dot">✳</span> A small corner of the internet for good apps.</span><span>Independent makers, thoughtful downloads.</span></footer>
        </main>
      </div>
      )}

      {selectedApp && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedApp(null); }}>
          <section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
            <button className="modal-close" onClick={() => setSelectedApp(null)} aria-label="Close"><X size={19} /></button>
            <div className={`detail-art ${selectedApp.art}`}><div className="detail-art-mark">{selectedApp.icon}</div><span className="detail-art-orbit" /><span className="detail-art-orbit orbit-b" /></div>
            <div className="detail-main">
              <div className={`app-icon ${selectedApp.iconColor}`}>{selectedApp.icon}</div>
              <div className="detail-title-row"><div><p className="detail-maker">{selectedApp.maker} <span>·</span> {selectedApp.category}</p><h2 id="detail-title">{selectedApp.name}</h2></div><button className="heart-button" aria-label="Save to favorites"><Heart size={19} /></button></div>
              <p className="detail-description">{selectedApp.description}</p>
              <div className="detail-stats"><div><strong><Star size={13} fill="currentColor" /> {selectedAppRating}</strong><span>{selectedAppReviews.length || selectedApp.reviews} reviews</span></div><i /><div><strong>{selectedApp.size}</strong><span>Download size</span></div><i /><div><strong>Everyone</strong><span>Rated for</span></div></div>
              <div className="detail-tags">{selectedApp.tags.map((tag) => <span key={tag}><Check size={12} /> {tag}</span>)}</div>
              <div className="detail-footer">
                <div><strong>{ownedApps.includes(selectedApp.id) ? "You own this" : formatPrice(selectedApp.price)}</strong><span>{ownedApps.includes(selectedApp.id) ? "One-time purchase" : "One-time purchase · yours to keep"}</span></div>
                <button className="primary-button" onClick={() => ownedApps.includes(selectedApp.id) ? download(selectedApp) : startCheckout(selectedApp)}>
                  {ownedApps.includes(selectedApp.id) ? <><Download size={16} /> Download</> : <><CreditCard size={16} /> Get this app</>}
                </button>
              </div>
              <p className="secure-note"><ShieldCheck size={14} /> No subscriptions. Pay once, own it for good.</p>
              <section className="reviews-section">
                <div className="reviews-heading"><h3><MessageCircle size={16} /> Reviews & comments</h3><span>{selectedAppReviews.length} reviews</span></div>
                {currentUser?.role === "member" && ownedApps.includes(selectedApp.id) && !reviews.some((review) => review.appId === selectedApp.id && review.authorEmail === currentUser.email) && (
                  <form className="review-form" onSubmit={(event) => submitReview(event, selectedApp)}>
                    <label className="review-rating-label">Your rating
                      <select value={reviewRating} onChange={(event) => setReviewRating(Number(event.target.value))}>
                        {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} {rating === 1 ? "star" : "stars"}</option>)}
                      </select>
                    </label>
                    <textarea value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} placeholder="What did you think? Share a helpful comment." required maxLength={500} />
                    <button className="review-submit" type="submit"><Send size={13} /> Post review</button>
                  </form>
                )}
                {currentUser?.role === "member" && !ownedApps.includes(selectedApp.id) && (
                  <p className="review-gate">Purchase this app to leave a verified review.</p>
                )}
                {(!currentUser || currentUser.role !== "member") && (
                  <p className="review-gate">{currentUser ? "Publisher and admin accounts can respond or moderate, but only regular users can review." : "Sign in as a regular user and purchase this app to leave a review."}</p>
                )}
                <div className="review-list">
                  {selectedAppReviews.map((review) => (
                    <article className="review-item" key={review.id}>
                      <div className="review-item-head">
                        <span className="review-avatar">{review.authorEmail.slice(0, 1).toUpperCase()}</span>
                        <strong>{review.authorEmail.split("@")[0]}</strong>
                        <span className="review-stars">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
                        {review.verifiedPurchase && <span className="verified-label">Verified purchase</span>}
                        {currentUser?.role === "admin" && <button className="review-delete" onClick={() => removeReview(review.id)} aria-label="Remove review"><Trash2 size={13} /></button>}
                      </div>
                      <p className="review-comment">{review.comment}</p>
                      {review.publisherReply && <div className="publisher-response"><strong>Publisher response</strong><p>{review.publisherReply}</p></div>}
                      {currentUser?.role === "publisher" && currentUser.email === selectedApp.publisherEmail && !review.publisherReply && (
                        <form className="reply-form" onSubmit={(event) => submitReply(event, review.id)}>
                          <input value={publisherReply} onChange={(event) => setPublisherReply(event.target.value)} placeholder="Reply to this review" required maxLength={300} />
                          <button aria-label="Send publisher reply" type="submit"><Send size={13} /></button>
                        </form>
                      )}
                    </article>
                  ))}
                  {!selectedAppReviews.length && <p className="no-reviews">No reviews yet. Be the first to share a thoughtful note.</p>}
                </div>
              </section>
            </div>
          </section>
        </div>
      )}

      {signInOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSignInOpen(false); }}>
          <section className="signin-modal" role="dialog" aria-modal="true" aria-labelledby="signin-title">
            <button className="modal-close" onClick={() => setSignInOpen(false)} aria-label="Close"><X size={19} /></button>
            <div className="signin-mark"><UserRound size={20} /></div>
            <p className="checkout-eyebrow">WELCOME TO ORBIT</p>
            {authVerificationPending ? (
              <>
                <h2 id="signin-title">Verify your email.</h2>
                <p className="signin-subtitle">Open the verification link sent to {authEmail.trim()} to activate your account.</p>
              </>
            ) : (
              <>
                <h2 id="signin-title">{authMode === "signin" ? "Welcome back." : "Let’s start the journey."}</h2>
                <p className="signin-subtitle">{authMode === "signin" ? "Sign in to continue your Orbit experience." : "Create your account and begin exploring."}</p>
                <div className="auth-mode-switch" role="tablist" aria-label="Account access">
                  <button type="button" role="tab" aria-selected={authMode === "signin"} className={authMode === "signin" ? "active" : ""} onClick={() => { setAuthMode("signin"); setAuthVerificationPending(false); setLoginError(""); setAuthNotice(""); setAuthConfirmPassword(""); }}>Sign in</button>
                  <button type="button" role="tab" aria-selected={authMode === "signup"} className={authMode === "signup" ? "active" : ""} onClick={() => { setAuthMode("signup"); setAuthVerificationPending(false); setLoginError(""); setAuthNotice(""); }}>Sign up</button>
                </div>
              </>
            )}
            {loginError && <p className="login-error" role="alert">{loginError}</p>}
            {authNotice && <p className="auth-notice" role="status">{authNotice}</p>}
            {authVerificationPending ? (
              <div className="auth-form">
                <button className="pay-button google-signin-button" type="button" onClick={() => { void checkEmailVerification(); }} disabled={authBusy}>
                  {authBusy ? "Please wait…" : "I've verified my email"} <ArrowRight size={16} />
                </button>
                <button className="auth-secondary-button" type="button" onClick={() => { void resendVerificationEmail(); }} disabled={authBusy}>Resend verification email</button>
                <button className="auth-secondary-button" type="button" onClick={() => { void useAnotherAccount(); }} disabled={authBusy}>Use another account</button>
              </div>
            ) : (
              <>
                {authMode === "signin" && (
                  <>
                    <button className="google-oauth-button" type="button" onClick={() => { void signInWithGoogle(); }} disabled={authBusy}>
                      <span className="google-oauth-mark" aria-hidden="true">G</span>
                      Continue with Google
                    </button>
                    <div className="auth-divider"><span>or continue with email</span></div>
                  </>
                )}
                <form className="auth-form" onSubmit={(event) => { void submitAuth(event); }}>
                  {authMode === "signup" && (
                    <>
                      <div className="signup-avatar-editor">
                        {authAvatarPreview
                          ? <img src={authAvatarPreview} alt="Profile photo preview" />
                          : <div className="profile-avatar-placeholder"><UserRound size={28} /></div>}
                        <label className="profile-avatar-upload">
                          {authAvatarFile ? "Change photo" : "Upload photo"}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={(event) => {
                              const file = event.target.files?.[0] ?? null;
                              setAuthAvatarFile(file);
                              setAuthAvatarPreview(file ? URL.createObjectURL(file) : "");
                            }}
                          />
                        </label>
                      </div>
                      <label>Full name<input type="text" autoComplete="name" value={authName} onChange={(event) => setAuthName(event.target.value)} maxLength={80} required /></label>
                    </>
                  )}
                  <label>Email address<input type="email" autoComplete="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} required /></label>
                  <label>Password<input type="password" autoComplete={authMode === "signin" ? "current-password" : "new-password"} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} minLength={8} required /></label>
                  {authMode === "signup" && (
                    <label>Confirm password<input type="password" autoComplete="new-password" value={authConfirmPassword} onChange={(event) => setAuthConfirmPassword(event.target.value)} minLength={8} required /></label>
                  )}
                  <button className="pay-button google-signin-button" type="submit" disabled={authBusy}>
                    {authBusy ? "Please wait…" : authMode === "signin" ? "Sign in" : "Create account"} <ArrowRight size={16} />
                  </button>
                </form>
                <p className="signin-warning"><CircleHelp size={13} /> Admin and publisher access is assigned by a trusted backend.</p>
              </>
            )}
          </section>
        </div>
      )}

      {accountOpen && currentUser && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAccountOpen(false); }}>
          <section className="signin-modal account-modal" role="dialog" aria-modal="true" aria-labelledby="account-title">
            <button className="modal-close" onClick={() => setAccountOpen(false)} aria-label="Close"><X size={19} /></button>
            <div className="signin-mark"><UserRound size={20} /></div>
            <p className="checkout-eyebrow">YOUR ORBIT ACCOUNT</p>
            <h2 id="account-title">{currentUser.name ? "Account information" : "Complete your profile."}</h2>
            <p className="signin-subtitle">{currentUser.name ? "Your account details are saved to your profile." : "You’re signed in. Add your name now, or come back to it later."}</p>
            <div className="account-details">
              <span>Email</span><strong>{currentUser.email}</strong>
              <span>Account type</span><strong>{roleLabels[currentUser.role]}</strong>
            </div>
            {profileError && <p className="login-error" role="alert">{profileError}</p>}
            <form className="auth-form" onSubmit={(event) => { void saveProfile(event); }}>
              <div className="profile-avatar-editor">
                {profileAvatarPreview
                  ? <img src={profileAvatarPreview} alt="Profile preview" />
                  : <div className="profile-avatar-placeholder"><UserRound size={28} /></div>}
                <label className="profile-avatar-upload">
                  Upload photo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      setProfileAvatarFile(file);
                      setProfileAvatarPreview(file ? URL.createObjectURL(file) : profileAvatarUrl);
                    }}
                  />
                </label>
              </div>
              <label>Your name<input autoComplete="name" value={profileName} onChange={(event) => setProfileName(event.target.value)} maxLength={80} required /></label>
              <button className="pay-button" type="submit" disabled={authBusy}>{authBusy ? "Saving…" : "Save profile"} <ArrowRight size={16} /></button>
            </form>
          </section>
        </div>
      )}

      {checkoutApp && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCheckoutApp(null); }}>
          <section className="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
            <button className="modal-close" onClick={() => setCheckoutApp(null)} aria-label="Close"><X size={19} /></button>
            <div className="checkout-eyebrow"><ShieldCheck size={15} /> SECURE CHECKOUT</div>
            <h2 id="checkout-title">Make it yours.</h2>
            <p className="checkout-subtitle">A one-time purchase. Yours to keep, always.</p>
            <div className="checkout-item">
              <div className={`app-icon ${checkoutApp.iconColor}`}>{checkoutApp.icon}</div>
              <div><strong>{checkoutApp.name}</strong><span>{checkoutApp.maker}</span></div>
              <strong className="checkout-price">{formatPrice(checkoutApp.price)}</strong>
            </div>
            <label className="payment-label">PAYMENT METHOD</label>
            <button className="payment-option" onClick={() => setPaymentMethod(paymentMethod === "••••  4242" ? "••••  1088" : "••••  4242")}>
              <span className="card-glyph"><CreditCard size={17} /></span>
              <span className="payment-text"><strong>Visa ending in {paymentMethod.slice(-4)}</strong><small>Demo payment method</small></span>
              <span className="radio-selected" />
            </button>
            <div className="checkout-total"><span>Total</span><strong>{formatPrice(checkoutApp.price)}</strong></div>
            <button className="pay-button" onClick={completePurchase}>Pay {formatPrice(checkoutApp.price)} <ArrowRight size={16} /></button>
            <p className="demo-disclaimer"><CircleHelp size={13} /> Demo checkout only. No real payment is processed.</p>
            <p className="terms-copy">By continuing, you agree to our <a href="#terms">Terms</a> and <a href="#privacy">Privacy Policy</a>.</p>
          </section>
        </div>
      )}

      {purchasedApp && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPurchasedApp(null); }}>
          <section className="success-modal" role="dialog" aria-modal="true" aria-labelledby="success-title">
            <button className="modal-close" onClick={() => setPurchasedApp(null)} aria-label="Close"><X size={19} /></button>
            <div className="success-check"><Check size={25} /></div>
            <p className="checkout-eyebrow">IT'S ALL YOURS</p>
            <h2 id="success-title">{purchasedApp.name} is unlocked.</h2>
            <p className="success-copy">Your demo purchase is complete. In a live store, your secure app download would start here.</p>
            <button className="pay-button" onClick={() => { download(purchasedApp); setPurchasedApp(null); }}><ArrowDownToLine size={17} /> Get {purchasedApp.name}</button>
            <button className="back-button" onClick={() => setPurchasedApp(null)}><ArrowLeft size={14} /> Back to discovering</button>
          </section>
        </div>
      )}

      {libraryOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setLibraryOpen(false); }}>
          <section className="library-modal" role="dialog" aria-modal="true" aria-labelledby="library-title">
            <button className="modal-close" onClick={() => setLibraryOpen(false)} aria-label="Close"><X size={19} /></button>
            <p className="checkout-eyebrow"><Heart size={14} /> YOUR COLLECTION</p>
            <h2 id="library-title">Your library</h2>
            <p className="library-subtitle">Everything you’ve unlocked, all in one place.</p>
            {ownedApps.length ? (
              <div className="library-list">
                {storeApps.filter((item) => ownedApps.includes(item.id)).map((item) => (
                  <div className="library-item" key={item.id}>
                    <div className={`app-icon ${item.iconColor}`}>{item.icon}</div>
                    <div className="library-item-name"><strong>{item.name}</strong><span>{item.maker}</span></div>
                    <button className="library-download" onClick={() => download(item)}><Download size={14} /> Download</button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="library-empty"><Sparkles size={20} /><strong>A fresh start.</strong><span>Your purchased apps will live here.</span><button className="text-button" onClick={() => { setLibraryOpen(false); handleCategory("For you"); }}>Find your first favorite <ArrowRight size={14} /></button></div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function ProductCard({
  item,
  index,
  owned,
  onOpen,
  onDownload,
  compact = false,
}: {
  item: AppItem;
  index: number;
  owned: boolean;
  onOpen: () => void;
  onDownload: () => void;
  compact?: boolean;
}) {
  return (
    <article className={`product-card ${compact ? "compact-card" : ""}`} style={{ animationDelay: `${index * 70}ms` }}>
      <button className={`product-art ${item.art}`} onClick={onOpen} aria-label={`View ${item.name}`}>
        <span className="art-shape shape-a" /><span className="art-shape shape-b" /><span className="art-spark">✳</span>
        {item.badge && <span className="product-badge">{item.badge}</span>}
        <span className="art-icon">{item.icon}</span>
        <span className="art-word">{item.name}</span>
      </button>
      <div className="product-info">
        <button className={`app-icon ${item.iconColor}`} onClick={onOpen} aria-label={`Open ${item.name}`}>{item.icon}</button>
        <div className="product-meta">
          <button className="product-name" onClick={onOpen}>{item.name}</button>
          <span>{item.maker}</span>
          <div className="product-rating"><Star size={11} fill="currentColor" /> {item.rating} <span>·</span> {item.category}</div>
        </div>
        <div className="product-buy">
          <strong>{owned ? "Owned" : formatPrice(item.price)}</strong>
          <button onClick={onDownload} aria-label={owned ? `Download ${item.name}` : `Buy ${item.name}`} title={owned ? "Download" : "Get app"}>
            {owned ? <Download size={15} /> : <ArrowRight size={15} />}
          </button>
        </div>
      </div>
      {!compact && <p className="product-description">{item.description}</p>}
    </article>
  );
}

export default App;
