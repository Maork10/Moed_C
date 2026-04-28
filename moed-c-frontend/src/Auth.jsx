import { useState } from 'react'
import { supabase } from './supabaseClient' // הייבוא של מנהל ההתחברות שלנו

export default function Auth({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false) // נוסיף משתנה כדי למנוע לחיצות כפולות

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    if (isLogin) {
      // ניסיון התחברות
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password,
      })

      if (error) alert("שגיאת התחברות: " + error.message)
      else onLogin() // התחברות הצליחה! מודיעים ל-App.jsx

    } else {
      // ניסיון הרשמה
      const { data, error } = await supabase.auth.signUp({
        email: email,
        password: password,
      })

      if (error) alert("שגיאת הרשמה: " + error.message)
      else {
        alert("החשבון נוצר בהצלחה! כעת תוכל/י להתחבר.")
        setIsLogin(true) // מעביר אותם אוטומטית למסך ההתחברות
      }
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-moed-lavender flex items-center justify-center p-4 font-sans text-left">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-2xl border-2 border-moed-indigo/5 transform transition-all">

        {/* EN-TÊTE */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-moed-indigo rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-500/30">
            <span className="text-white text-3xl font-black">M</span>
          </div>
          <h1 className="text-3xl font-black text-moed-indigo mb-2">Moed C</h1>
          <p className="text-gray-400 font-bold text-sm">
            {isLogin ? "Welcome back, student!" : "Start tracking your academic journey."}
          </p>
        </div>

        {/* FORMULAIRE */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="text-[10px] uppercase text-gray-400 font-bold ml-1">Email Address</label>
            <input
              type="email"
              placeholder="student@university.edu"
              className="w-full mt-1 p-4 bg-gray-50 rounded-xl border border-gray-100 font-bold text-gray-800 focus:outline-none focus:border-moed-indigo focus:ring-1 focus:ring-moed-indigo transition"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="text-[10px] uppercase text-gray-400 font-bold ml-1">Password</label>
            <input
              type="password"
              placeholder="••••••••"
              className="w-full mt-1 p-4 bg-gray-50 rounded-xl border border-gray-100 font-bold text-gray-800 focus:outline-none focus:border-moed-indigo focus:ring-1 focus:ring-moed-indigo transition"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {/* BOUTON D'ACTION PRINCIPAL */}
          <button
             type="submit"
             disabled={loading}
             className="w-full py-4 rounded-xl bg-moed-indigo text-white font-black text-lg hover:bg-indigo-700 transition shadow-lg shadow-indigo-500/30 mt-6 disabled:bg-gray-400"
          >
            {loading ? "Loading..." : (isLogin ? "Sign In" : "Create Account")}
          </button>
        </form>

        {/* BOUTON BASCULE LOGIN / SIGNUP */}
        <div className="mt-8 text-center pt-6 border-t border-gray-100">
          <p className="text-sm text-gray-500 font-bold">
            {isLogin ? "Don't have an account?" : "Already have an account?"}
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="ml-2 text-moed-green font-black hover:text-emerald-600 transition"
              type="button"
            >
              {isLogin ? "Sign Up" : "Log In"}
            </button>
          </p>
        </div>

      </div>
    </div>
  )
}