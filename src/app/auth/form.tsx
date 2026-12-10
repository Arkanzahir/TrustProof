"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function AuthForm({ mode, configured }: { mode: "login" | "register"; configured: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const isRegister = mode === "register";
  const requestedNext = searchParams.get("next") ?? "";
  const next = requestedNext === "/dashboard" || requestedNext === "/invite" || requestedNext === "/agreements/new" ||
    /^\/agreements\/[0-9a-f-]{36}$/i.test(requestedNext)
    ? requestedNext : "/onboarding/keys";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured) return;
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      if (isRegister) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
          },
        });
        if (error) throw error;
        if (data.session) {
          router.replace(next);
          router.refresh();
        } else setMessage("Cek email untuk menyelesaikan pendaftaran.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        router.replace(next);
        router.refresh();
      }
    } catch {
      setMessage(isRegister ? "Pendaftaran gagal. Periksa data atau coba lagi nanti." : "Email atau password tidak cocok.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-shell">
    <section className="auth-card">
      <Link href="/" className="auth-brand"><span className="brand-mark"><ShieldCheck size={17}/></span>trustproof</Link>
      <div className="eyebrow">AKUN TRUSTPROOF</div>
      <h1>{isRegister ? "Buat akun" : "Selamat datang kembali"}</h1>
      <p className="auth-intro">{isRegister ? "Gunakan email untuk membuat ruang kerja privat." : "Masuk untuk melanjutkan ke ruang kerja."}</p>
      {!configured ? <div className="auth-alert" role="status"><b>Supabase belum terhubung.</b><span>Salin .env.example ke .env.local, lalu isi Project URL dan Publishable key dari pengaturan Supabase.</span><Link href="/">Kembali ke demo lokal</Link></div> : <>
        {searchParams.get("error") && <div className="auth-alert" role="alert">{searchParams.get("error") === "setup" ? "Auth belum dikonfigurasi." : "Link konfirmasi tidak berlaku. Coba masuk lagi."}</div>}
        <form className="auth-form" onSubmit={submit}>
          {isRegister && <label>Nama tampilan<input required maxLength={80} autoComplete="nickname" value={displayName} onChange={e=>setDisplayName(e.target.value)}/></label>}
          <label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
          <label>Password<input required type="password" minLength={8} autoComplete={isRegister?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)}/></label>
          {message && <div className="auth-message" role="status">{message}</div>}
          <button className="primary-button full" disabled={busy}>{busy?"Memproses…":isRegister?"Daftar":"Masuk"}<ArrowRight size={16}/></button>
        </form>
      </>}
      <div className="auth-switch">{isRegister?"Sudah punya akun?":"Belum punya akun?"} <Link href={isRegister?"/login":"/register"}>{isRegister?"Masuk":"Daftar"}</Link></div>
      <div className="auth-footnote">Private key ECC dibuat dan tetap berada pada browser perangkatmu.</div>
    </section>
  </main>;
}
