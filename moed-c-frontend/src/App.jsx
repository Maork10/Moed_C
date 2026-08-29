import { useState, useEffect } from 'react'
import Auth from './Auth'
import { supabase } from './supabaseClient' // <--- ייבוא הלקוח של Supabase
import { BeatLoader } from 'react-spinners'

const API_URL = import.meta.env.VITE_API_URL || 'https://moed-c.onrender.com';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [courses, setCourses] = useState([])
  const [activeYear, setActiveYear] = useState("")
  const [isUploading, setIsUploading] = useState(false)

  const [editingCourseId, setEditingCourseId] = useState(null)
  const [editForm, setEditForm] = useState({ course_name: '', grade: '', credits: 0, semester: '', year: '' })

  const [isAddingNew, setIsAddingNew] = useState(false)

  // --- פונקציית עזר להבאת Headers מאובטחים ---
const getAuthHeaders = async (isJson = true) => {
    const { data: { session } } = await supabase.auth.getSession()
    const headers = {
      'Authorization': `Bearer ${session?.access_token}`
    }
    if (isJson) headers['Content-Type'] = 'application/json'
    return headers
  }


 const fetchCourses = async () => {
    try {
      const headers = await getAuthHeaders()
      const res = await fetch(`${API_URL}/courses/`, { headers })

      if (res.status === 401) {
        setIsAuthenticated(false)
        return
      }

      // אם השרת מחזיר שגיאה 500, לא ננסה להפוך אותה לרשימה
      if (!res.ok) {
        console.error("Server returned an error:", res.status)
        setCourses([]) // שומרים על רשימה ריקה כדי שהאתר לא יקרוס
        return
      }

      const data = await res.json()

      // בודקים שבאמת קיבלנו רשימה (Array)
      if (Array.isArray(data)) {
        setCourses(data)
        // ... שאר הלוגיקה של שנים וסמסטרים ...
      } else {
        setCourses([])
      }
    } catch (err) {
      console.error("API Error:", err)
      setCourses([])
    }
  }


  useEffect(() => {
    // בודקים סשן רק פעם אחת בטעינת האפליקציה
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        setIsAuthenticated(true)
        fetchCourses()
      }
    }

    checkSession()

    // מאזינים לשינויים במצב ההתחברות (למשל אם המשתמש התנתק)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(!!session)
      if (session) fetchCourses()
    })

    return () => subscription.unsubscribe()
  }, []) // <--- חשוב מאוד: מערך ריק מבטיח שזה ירוץ רק פעם אחת!

  // --- לוגיקת חישובים (ללא שינוי) ---
  const validCourses = courses.filter(c => {
    if (c.is_included === false) return false
    const g = String(c.grade).trim()
    return g !== "0" && g !== "0.0" && g !== "None" && g !== ""
  })

  const totalCredits = validCourses.reduce((acc, c) => {
    const gradeStr = String(c.grade).toUpperCase()
    const isPassString = ["B", "PASS", "CREDIT", "EXEMPT"].includes(gradeStr)
    const numericGrade = parseFloat(c.grade)
    if (isPassString || (!isNaN(numericGrade) && numericGrade >= 60)) {
      return acc + (c.credits || 0)
    }
    return acc
  }, 0)

  const calculateGPA = () => {
    const validCoursesForGPA = validCourses.filter(c => {
      const gradeStr = String(c.grade).toUpperCase()
      const isPassString = ["B", "PASS", "CREDIT", "EXEMPT"].includes(gradeStr)
      const isNumeric = !isNaN(parseFloat(c.grade))
      return !isPassString && isNumeric && c.credits > 0
    })

    if (validCoursesForGPA.length === 0) return "0.00"
    const totalPoints = validCoursesForGPA.reduce((acc, c) => acc + (parseFloat(c.grade) * c.credits), 0)
    const creditsForGPA = validCoursesForGPA.reduce((acc, c) => acc + c.credits, 0)
    return (totalPoints / creditsForGPA).toFixed(2)
  }

  // --- העלאת קובץ PDF מאובטחת ---
  const handleFileUpload = async (event) => {
    const file = event.target.files[0]
    event.target.value = ""
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)

    setIsUploading(true)
    try {
      const headers = await getAuthHeaders(false) // false כי זה FormData
      const response = await fetch(`${API_URL}/upload-transcript/`, {
        method: 'POST',
        headers: headers,
        body: formData,
      })
      if (response.ok) fetchCourses()
    } catch (error) {
      console.error("Upload failed:", error)
    } finally {
      setIsUploading(false)
    }
  }

  // --- עריכה ושמירה מאובטחת ---
  const startEditing = (course) => {
    setIsAddingNew(false)
    setEditingCourseId(course.id)
    setEditForm({ course_name: course.course_name, grade: course.grade, credits: course.credits, semester: course.semester, year: course.year })
  }

  const handleFormChange = (e, field) => {
    setEditForm({ ...editForm, [field]: e.target.value })
  }

  const saveEdit = async (courseId) => {
    const courseToUpdate = courses.find(c => c.id === courseId)
    setEditingCourseId(null)

    try {
      const headers = await getAuthHeaders()
      await fetch(`${API_URL}/courses/${courseId}`, {
        method: 'PUT',
        headers: headers,
        body: JSON.stringify({
          course_name: editForm.course_name,
          grade: editForm.grade,
          credits: parseFloat(editForm.credits) || 0,
          is_included: courseToUpdate.is_included !== false
        })
      })
      fetchCourses()
    } catch (err) { console.error("Erreur de sauvegarde", err) }
  }

  // --- מחיקה מאובטחת ---
  const deleteCourse = async (courseId) => {
    try {
      const headers = await getAuthHeaders()
      await fetch(`${API_URL}/courses/${courseId}`, {
        method: 'DELETE',
        headers: headers
      })
      fetchCourses()
    } catch (err) { console.error("Erreur de suppression", err) }
  }

  // --- שינוי מצב "כלול בממוצע" ---
  const toggleCourseInclusion = async (course, e) => {
    e.stopPropagation()
    const newStatus = course.is_included === false ? true : false
    try {
      const headers = await getAuthHeaders()
      await fetch(`${API_URL}/courses/${course.id}`, {
        method: 'PUT',
        headers: headers,
        body: JSON.stringify({
          course_name: course.course_name, grade: course.grade, credits: course.credits, is_included: newStatus
        })
      })
      fetchCourses()
    } catch (err) { console.error("Erreur toggle", err) }
  }

  // --- הוספה ידנית מאובטחת ---
  const startAddingNew = () => {
    setEditingCourseId(null)
    setIsAddingNew(true)
    setEditForm({
      course_name: '',
      grade: '',
      credits: 0,
      semester: 'Fall',
      year: activeYear || '2025-2026'
    })
  }

  const saveNewCourse = async () => {
    if (!editForm.course_name || !editForm.grade) return

    try {
      const headers = await getAuthHeaders()
      const response = await fetch(`${API_URL}/courses/`, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          course_name: editForm.course_name,
          grade: editForm.grade,
          credits: parseFloat(editForm.credits) || 0,
          semester: editForm.semester,
          year: editForm.year,
          is_included: true
        })
      })
      if (response.ok) {
        fetchCourses()
        setIsAddingNew(false)
        setActiveYear(editForm.year)
      }
    } catch (err) { console.error("Erreur d'ajout", err) }
  }

  // --- סינון נתונים לתצוגה ---
  const allDisplayableCourses = courses.filter(c => {
    const g = String(c.grade).trim()
    return g !== "0" && g !== "0.0" && g !== "None" && g !== ""
  })

  const groupedData = allDisplayableCourses.reduce((acc, course) => {
    const { year, semester } = course
    if (!acc[year]) acc[year] = {}
    if (!acc[year][semester]) acc[year][semester] = []
    acc[year][semester].push(course)
    return acc
  }, {})

  const years = Object.keys(groupedData).sort().reverse()
  const semesterLabels = { "Fall": "Semester A", "Spring": "Semester B", "Summer": "Semester Elul" }

  // --- מסך התחברות ---
  if (!isAuthenticated) {
    return <Auth onLogin={() => setIsAuthenticated(true)} />
  }

  return (
    <div className="min-h-screen bg-moed-lavender p-4 font-sans text-left">
      <div className="max-w-md mx-auto pb-24">

        {/* DASHBOARD HEADER */}
        <div className="bg-moed-indigo text-white rounded-3xl p-6 shadow-xl mb-6">
          <div className="flex justify-between items-start mb-6">
            <h1 className="text-2xl font-bold">Academic Manager</h1>
            <button
              onClick={() => { supabase.auth.signOut(); setIsAuthenticated(false); }}
              className="text-[10px] bg-white/20 px-3 py-1 rounded-lg hover:bg-white/30 transition"
            >
              Sign Out
            </button>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="border-r border-white/10">
              <p className="text-[10px] uppercase opacity-60">Courses</p>
              <p className="text-xl font-bold">{validCourses.length}</p>
            </div>
            <div className="border-r border-white/10">
              <p className="text-[10px] uppercase opacity-60">Total Credits</p>
              <p className="text-xl font-bold">{totalCredits.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase opacity-60">Current GPA</p>
              <p className="text-xl font-bold">{calculateGPA()}</p>
            </div>
          </div>
        </div>

        {/* YEAR SELECTOR */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2 no-scrollbar">
          {years.map(year => (
            <button
              key={year}
              onClick={() => { setActiveYear(year); setIsAddingNew(false); }}
              className={`flex-none px-6 py-3 rounded-2xl font-bold transition ${activeYear === year ? 'bg-moed-card text-white shadow-md' : 'bg-white text-moed-indigo shadow-sm'}`}
            >
              {year}
            </button>
          ))}
        </div>

        {/* BOUTON D'AJOUT MANUEL */}
        <div className="flex justify-center mb-6">
          <button
            onClick={startAddingNew}
            className="w-full bg-white text-moed-indigo border-2 border-dashed border-moed-indigo/30 font-bold py-3 px-6 rounded-2xl hover:bg-indigo-50 transition shadow-sm flex items-center justify-center gap-2"
          >
            <span className="text-xl">+</span> Add Course Manually
          </button>
        </div>

        {/* FORMULAIRE D'AJOUT MANUEL */}
        {isAddingNew && (
          <div className="bg-white rounded-2xl p-5 shadow-lg border-2 border-moed-green transform scale-[1.02] transition-transform mb-8">
            <h3 className="text-moed-green font-black mb-4">Create New Course</h3>
            <div className="mb-4">
              <label className="text-[10px] uppercase text-gray-400 font-bold ml-1">Course Name</label>
              <input type="text" placeholder="e.g. Advanced AI" className="w-full mt-1 p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold text-gray-800"
                value={editForm.course_name} onChange={(e) => handleFormChange(e, 'course_name')}
              />
            </div>
            <div className="flex gap-3 mb-4">
              <div className="flex-1">
                <label className="text-[10px] uppercase text-gray-400 font-bold ml-1">Grade / Pass</label>
                <input type="text" placeholder="100" className="w-full mt-1 p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold text-center"
                  value={editForm.grade} onChange={(e) => handleFormChange(e, 'grade')}
                />
              </div>
              <div className="flex-1">
                <label className="text-[10px] uppercase text-gray-400 font-bold ml-1">Credits</label>
                <input type="number" step="0.5" className="w-full mt-1 p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold text-center"
                  value={editForm.credits} onChange={(e) => handleFormChange(e, 'credits')}
                />
              </div>
            </div>
            <div className="flex gap-3 mb-6">
              <div className="flex-1">
                <label className="text-[10px] uppercase text-gray-400 font-bold ml-1">Semester</label>
                <select className="w-full mt-1 p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold text-gray-700"
                  value={editForm.semester} onChange={(e) => handleFormChange(e, 'semester')}>
                  <option value="Fall">Semester A</option>
                  <option value="Spring">Semester B</option>
                  <option value="Summer">Semester Elul</option>
                </select>
              </div>
              <div className="flex-1">
                <label className="text-[10px] uppercase text-gray-400 font-bold ml-1">Year</label>
                <input type="text" placeholder="2025-2026" className="w-full mt-1 p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold text-center text-gray-700"
                  value={editForm.year} onChange={(e) => handleFormChange(e, 'year')}
                />
              </div>
            </div>
            <div className="flex justify-between gap-2 border-t pt-4">
              <button onClick={() => setIsAddingNew(false)} className="flex-1 py-3 rounded-xl bg-gray-100 text-gray-600 font-bold hover:bg-gray-200 transition">Cancel</button>
              <button onClick={saveNewCourse} className="flex-[2] py-3 rounded-xl bg-moed-green text-white font-bold hover:bg-emerald-600 transition shadow-md shadow-green-500/20">Add Course</button>
            </div>
          </div>
        )}

        {/* LISTE DES COURS */}
        {activeYear && groupedData[activeYear] && Object.entries(groupedData[activeYear]).map(([sem, semesterCourses]) => (
          <div key={sem} className="mb-10">
            <h3 className="text-lg font-black text-moed-indigo uppercase mb-4 px-2">{semesterLabels[sem] || sem}</h3>
            <div className="space-y-3">
              {semesterCourses.map((course) => {
                const isActive = course.is_included !== false
                return (
                  <div key={course.id}>
                    {editingCourseId === course.id ? (
                      <div className="bg-white rounded-2xl p-5 shadow-lg border-2 border-moed-indigo/10 transform scale-[1.02] transition-transform">
                        <div className="mb-4">
                          <label className="text-[10px] uppercase text-gray-400 font-bold ml-1">Course Name</label>
                          <input type="text" className="w-full mt-1 p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold text-gray-800"
                            value={editForm.course_name} onChange={(e) => handleFormChange(e, 'course_name')}
                          />
                        </div>
                        <div className="flex gap-3 mb-6">
                          <div className="flex-1">
                            <label className="text-[10px] uppercase text-gray-400 font-bold ml-1">Grade</label>
                            <input type="text" className="w-full mt-1 p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold text-center"
                              value={editForm.grade} onChange={(e) => handleFormChange(e, 'grade')}
                            />
                          </div>
                          <div className="flex-1">
                            <label className="text-[10px] uppercase text-gray-400 font-bold ml-1">Credits</label>
                            <input type="number" step="0.5" className="w-full mt-1 p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold text-center"
                              value={editForm.credits} onChange={(e) => handleFormChange(e, 'credits')}
                            />
                          </div>
                        </div>
                        <div className="flex justify-between gap-2 border-t pt-4">
                          <button onClick={() => setEditingCourseId(null)} className="flex-1 py-3 rounded-xl bg-gray-100 text-gray-600 font-bold hover:bg-gray-200 transition">Cancel</button>
                          <button onClick={() => deleteCourse(course.id)} className="flex-1 py-3 rounded-xl bg-red-500 text-white font-bold hover:bg-red-600 transition shadow-md shadow-red-500/20">Delete</button>
                          <button onClick={() => saveEdit(course.id)} className="flex-1 py-3 rounded-xl bg-moed-indigo text-white font-bold hover:bg-moed-card transition shadow-md shadow-indigo-500/20">Save</button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => startEditing(course)}
                        className={`bg-white rounded-2xl p-4 flex justify-between items-center cursor-pointer border border-transparent transition shadow-sm hover:shadow-md ${!isActive ? 'opacity-50 grayscale' : ''}`}
                      >
                        <div className="flex-1">
                          <p className={`font-bold text-sm pr-4 ${!isActive ? 'text-gray-400 line-through' : 'text-gray-800'}`}>{course.course_name}</p>
                          <p className="text-[10px] text-gray-400 italic mt-1">{course.credits} Credits</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <p className={`font-black text-lg ${!isActive ? 'text-gray-400' : (parseFloat(course.grade) < 60 ? 'text-red-500' : 'text-moed-indigo')}`}>
                            {course.grade === 'B' ? 'PASS' : course.grade}
                          </p>
                          <div
                            onClick={(e) => toggleCourseInclusion(course, e)}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors border-2 ${isActive ? 'bg-moed-green border-moed-green text-white' : 'bg-gray-50 border-gray-200 text-transparent'}`}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path>
                            </svg>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}

       {/* FLOATING UPLOAD BUTTON */}
        <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50 pointer-events-none">
          <label className={`pointer-events-auto w-16 h-16 rounded-full flex items-center justify-center text-white shadow-2xl transition ${isUploading ? 'bg-gray-400 cursor-not-allowed' : 'bg-moed-green hover:scale-110 text-4xl font-light cursor-pointer'}`} title="Upload Transcript PDF">
            {isUploading ? (
              <BeatLoader color="#ffffff" size={8} speedMultiplier={0.7} />
            ) : (
              <span className="mb-1">+</span>
            )}
            <input type="file" className="hidden" accept=".pdf" onChange={handleFileUpload} disabled={isUploading} />
          </label>
        </div>

      </div>
    </div>
  )
}

export default App