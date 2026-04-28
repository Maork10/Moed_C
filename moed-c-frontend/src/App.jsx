import { useState, useEffect } from 'react'

function App() {
  const [courses, setCourses] = useState([])
  const [activeYear, setActiveYear] = useState("")
  const [isUploading, setIsUploading] = useState(false)
  const [editingCourseId, setEditingCourseId] = useState(null)
  const [editForm, setEditForm] = useState({ course_name: '', grade: '', credits: 0 })

  const fetchCourses = () => {
    fetch('http://localhost:8000/courses/')
      .then(res => res.json())
      .then(data => {
        setCourses(data)
        if (data.length > 0 && !activeYear) {
          const years = [...new Set(data.map(c => c.year))].sort().reverse()
          setActiveYear(years[0])
        }
      })
      .catch(err => console.error("API Error:", err))
  }

  useEffect(() => {
    fetchCourses()
  }, [])

  // --- LOGIQUE DE CALCUL ---
  // 1. On filtre les cours valides ET ceux qui sont cochés (is_included !== false)
  const validCourses = courses.filter(c => {
    if (c.is_included === false) return false // <-- NOUVELLE RÈGLE
    const g = String(c.grade).trim()
    return g !== "0" && g !== "0.0" && g !== "None" && g !== ""
  })

  // 2. On calcule les crédits
  const totalCredits = validCourses.reduce((acc, c) => {
    const gradeStr = String(c.grade).toUpperCase()
    const isPassString = ["B", "PASS", "CREDIT", "EXEMPT"].includes(gradeStr)
    const numericGrade = parseFloat(c.grade)

    if (isPassString || (!isNaN(numericGrade) && numericGrade >= 60)) {
      return acc + (c.credits || 0)
    }
    return acc
  }, 0)

  // 3. On calcule le GPA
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

  // --- ACTIONS ---
  const handleFileUpload = async (event) => {
    const file = event.target.files[0]
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)

    setIsUploading(true)
    try {
      const response = await fetch('http://localhost:8000/upload-transcript/', {
        method: 'POST',
        body: formData,
      })
      if (response.ok) fetchCourses()
    } catch (error) { console.error("Upload failed:", error) }
    finally { setIsUploading(false) }
  }

  const startEditing = (course) => {
    setEditingCourseId(course.id)
    setEditForm({ course_name: course.course_name, grade: course.grade, credits: course.credits })
  }

  const handleFormChange = (e, field) => {
    setEditForm({ ...editForm, [field]: e.target.value })
  }

  const saveEdit = async (courseId) => {
    const courseToUpdate = courses.find(c => c.id === courseId)
    const updatedCourses = courses.map(c =>
      c.id === courseId ? { ...c, ...editForm, credits: parseFloat(editForm.credits) || 0 } : c
    )
    setCourses(updatedCourses)
    setEditingCourseId(null)

    try {
      await fetch(`http://localhost:8000/courses/${courseId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_name: editForm.course_name,
          grade: editForm.grade,
          credits: parseFloat(editForm.credits) || 0,
          is_included: courseToUpdate.is_included !== false
        })
      })
    } catch (err) { console.error("Erreur de sauvegarde", err) }
  }

  const deleteCourse = async (courseId) => {
    setCourses(courses.filter(c => c.id !== courseId))
    setEditingCourseId(null)
    try {
      await fetch(`http://localhost:8000/courses/${courseId}`, { method: 'DELETE' })
    } catch (err) { console.error("Erreur de suppression", err) }
  }

  // --- NOUVELLE ACTION : COCHER/DÉCOCHER UN COURS ---
  const toggleCourseInclusion = async (course, e) => {
    e.stopPropagation() // Empêche d'ouvrir le mode édition quand on clique sur la case

    // Si is_included n'existe pas, on considère qu'il était True, donc il devient False
    const newStatus = course.is_included === false ? true : false

    // 1. Mise à jour visuelle instantanée
    setCourses(courses.map(c => c.id === course.id ? { ...c, is_included: newStatus } : c))

    // 2. Sauvegarde en base de données
    try {
      await fetch(`http://localhost:8000/courses/${course.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_name: course.course_name,
          grade: course.grade,
          credits: course.credits,
          is_included: newStatus
        })
      })
    } catch (err) { console.error("Erreur toggle", err) }
  }

  // --- REGROUPEMENT ---
  // On regroupe TOUS les cours (même les décochés) pour qu'ils restent visibles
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

  return (
    <div className="min-h-screen bg-moed-lavender p-4 font-sans text-left">
      <div className="max-w-md mx-auto pb-24">

        <div className="bg-moed-indigo text-white rounded-3xl p-6 shadow-xl mb-6">
          <h1 className="text-2xl font-bold mb-6">Academic Manager</h1>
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

        <div className="flex gap-2 mb-8 overflow-x-auto pb-2 no-scrollbar">
          {years.map(year => (
            <button
              key={year}
              onClick={() => setActiveYear(year)}
              className={`flex-none px-6 py-3 rounded-2xl font-bold transition ${activeYear === year ? 'bg-moed-card text-white' : 'bg-white text-moed-indigo'}`}
            >
              {year}
            </button>
          ))}
        </div>

        {activeYear && groupedData[activeYear] && Object.entries(groupedData[activeYear]).map(([sem, semesterCourses]) => (
          <div key={sem} className="mb-10">
            <h3 className="text-lg font-black text-moed-indigo uppercase mb-4 px-2">{semesterLabels[sem] || sem}</h3>

            <div className="space-y-3">
              {semesterCourses.map((course) => {
                const isActive = course.is_included !== false

                return (
                  <div key={course.id}>
                    {editingCourseId === course.id ? (
                      /* VUE ÉDITION */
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

                      /* VUE NORMALE AVEC LA CHECKBOX */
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

                          {/* LE BOUTON CHECKBOX */}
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

        <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto p-6 flex justify-center pointer-events-none">
          <label className={`pointer-events-auto w-16 h-16 rounded-full flex items-center justify-center text-white text-3xl shadow-2xl cursor-pointer transition ${isUploading ? 'bg-gray-400' : 'bg-moed-green hover:scale-110'}`}>
            {isUploading ? '...' : '+'}
            <input type="file" className="hidden" accept=".pdf" onChange={handleFileUpload} disabled={isUploading} />
          </label>
        </div>

      </div>
    </div>
  )
}

export default App