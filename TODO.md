# Admin Jobs Page Implementation

## Tasks
- [x] Create `src/pages/AdminJobs.tsx` component with job listing, editing, and deletion functionality
- [x] Add `/admin/jobs` route to `src/App.tsx`
- [x] Test the admin jobs page at http://localhost:8080/admin/jobs (frontend on 8081, backend on 3000)

## Details
- Use JobService for data operations (getJobs, updateJob, deleteJob)
- Include table with job details (title, department, status, deadline, actions)
- Add edit and delete buttons with confirmation dialogs
- Ensure admin role authentication
- Follow existing UI patterns from AdminDashboard.tsx
