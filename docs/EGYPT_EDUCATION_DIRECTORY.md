# FLOQ Egypt Education Directory and Multi-Institution Scope

## Product paths
FLOQ supports two independent student registration paths:
- University path: gender, university, approved sport-sciences/physical-education faculty, first-year cohort, optional student number and division.
- School path: governorate, school type, school name, educational directorate, and one of grades 1–12.

The registration wizard is available at `/student/register/`. The student login at `/student/` links to this wizard rather than keeping all registration fields in one form.

## Database model
- `universities_directory`: canonical institution rows.
- `institution_faculties`: university-linked faculties and gender-specific branches, with verification status and source URL.
- `profiles`: student affiliation, gender, education track, university/faculty, cohort, school, and grade.
- `school_directory`: verified school registry. The first 11 records are now verified schools from Kafr El Sheikh Directorate, each linked to its official school detail record. The admin panel supports CSV import (up to 20,000 rows per file), source validation, pagination, and manual approval.
- University-scoped content tables: classes, question banks, exams, assignments, learning resources, video resources, exam schedules, learning challenges, practical rubrics, practical assessments, and teacher content submissions.

## Isolation rules
- A student's university/faculty is recorded in the profile during the auth-user creation trigger, so it is persisted even if email confirmation delays the first browser session.
- Students cannot self-edit their university/faculty affiliation after registration; changes require an administrator.
- A faculty must belong to the selected university, be active, and have an approved official-source status.
- Gender-specific branches are checked on the database side.
- University-specific published content is visible only to students with the same `university_id`; null `university_id` is the intentional global-content scope.
- Anonymous users can read only global public content, not university-specific resources.
- Teachers create scoped content only within the university assigned to their profile. Administrators assign teacher university scope using `admin_assign_teacher_university`.
- School students see grade-matched content and global content; university-specific content is not shown to them.
- Student numbers are not exposed in public directory queries.

## Initial university faculty data
The initial faculty/branch set used Tanta University's official faculty directory as a starting reference. Institution-specific URLs must be reconciled against each university's own current official source; the Assiut Faculty of Sport Sciences row now points to its own official faculty site:
https://phy.tanta.edu.eg/unit_labs/faclts.aspx

The list is a useful official starting point, not a guarantee that every faculty name, current naming convention, or branch arrangement has been reconciled against each university's own current admissions rules. Administrators should verify names, branch availability, and official URLs before treating any new row as approved.

Beni Suef's official Faculty of Sport Sciences site documents first-year study and its department structure. It describes specialization/department distribution as dependent on student preferences, department capacity, and academic performance; therefore the registration wizard asks for the first year only and makes division optional rather than inventing an early specialization:
https://www.sport.bsu.edu.eg/
https://www.bsu.edu.eg/Content.aspx?cat_id=13&section_id=7421
https://www.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11186

## School system
The initial general-school grades are already seeded in `education_stages` and `grades`:
- Primary: grades 1–6.
- Preparatory: grades 1–3.
- Secondary: grades 1–3.

The Ministry of Education's published strategy describes the national education structure and school types:
https://moe.gov.eg/media/ekfp2puv/strategic_plan_en.pdf

The Kafr El Sheikh Education Directorate publishes an official school directory with individual school detail pages: https://kfsedu.gov.eg/schools. FLOQ currently contains 11 verified sample records from that directory across one governorate only; this is not a complete Kafr El Sheikh list or a national directory. The Ministry/EMIS directory should be imported only from an official reusable dataset with a clear update date and school identifiers. The Ministry's public EMIS portal identifies a «دليل المدارس المصرية» service (https://emis.gov.eg/), but the public page available during this review did not expose a downloadable national CSV/API or a stable public record export. Therefore no non-Kafr-El-Sheikh schools have been marked verified merely from third-party listings. A community directory that lists schools across 27 governorates was discovered, but it is not an official Ministry source and is not suitable for automatic verified import. The registration wizard accepts manual school names while the national registry is incomplete. Unverified schools are not exposed as verified suggestions.

## Official governorate portals reviewed

The following official directorate sources were checked. They help identify the source owner and the next import path, but they are not themselves a verified school-by-school export:

- **Giza:** https://pre.gizaedu.net/portal/ — the directorate portal lists a «بيانات المدارس» system for school data, buildings, equipment, and facilities for 2026/2027. The page is an application entry point; no public CSV/API or openly accessible individual school records were exposed during this review.
- **Alexandria:** https://www.alex-edu.com/ — the directorate site lists its educational administrations (including Montaza, East, Central, West, Gomrok, Agami, Amreya, and Borg El Arab). The public pages found identify administrations and contact details, not a complete list of school records.
- **Cairo:** https://www.cairomoe.net/ — the directorate site provides public services and announcements, but the pages reviewed did not expose a school directory export.
- **Ministry EMIS:** https://emis.gov.eg/ — the public portal identifies the Egyptian school directory service, but a stable public bulk export/API was not found.

Import status remains unchanged: only the 11 source-verified Kafr El Sheikh schools are marked verified in FLOQ. The reviewed portals are recorded as authoritative leads for obtaining an approved export from the directorates; do not turn an administration page or an authenticated data-entry system into a fabricated school list.

## Current limitations / next phases
1. Import and reconcile the full official school registry (school code, directorate, stage, type, status); current verified sample: 11 schools in Kafr El Sheikh, 1 governorate covered.
2. Reconcile every sport-sciences faculty against each university's official site and current 2026/27 regulations.
3. Add multi-institution teacher memberships for teachers serving more than one university.
4. Add admin review workflow for student transfer/correction requests.
5. Apply university filters to public teacher profile pages only where content is institution-specific.
6. Add year-specific subjects, course plans, practical assessment rubrics, schedules, and results per faculty.
7. Add school-level class memberships and institution-scoped school content.
8. Test role isolation with separate real student accounts from two universities and two schools.

## Free-service constraint
No paid AI API, paid domain, paid hosting plan, or auto-billed integration is required by this architecture. Keep the public deployment on the current free GitHub Pages setup and Supabase free-tier project until the owner explicitly authorizes a different cost model. Free-tier limits must be monitored before any nationwide campaign.

## Student interface and learning design
The student dashboard should prioritize:
- A single clear next action (continue a lesson, resume an unfinished exam, or open the next scheduled activity).
- A short progress summary with meaningful next steps, not just scores.
- Student-controlled privacy settings for public leaderboards and sharing.
- Multiple ways to access and demonstrate learning (text, video, downloadable material, practical assessment, and keyboard-accessible interactions).
- Feedback that explains what to improve and links directly to a practice activity.
- Responsive, uncluttered navigation with visible focus, clear labels, keyboard support, and sufficient touch targets.

These choices follow the CAST UDL 3.0 principles of engagement, representation, and action/expression:
https://udlguidelines.cast.org/
https://udlguidelines.cast.org/engagement/
https://udlguidelines.cast.org/representation/
https://udlguidelines.cast.org/action-expression/

Accessibility acceptance should use WCAG 2.2 as the reference, especially keyboard focus, visible labels, target size, and focus not being obscured:
https://www.w3.org/TR/WCAG22/

A learner-dashboard research paper also recommends customizability, helping students make sense of their data, actionable insights, and embedding the dashboard in actual learning workflows:
https://doi.org/10.1108/JARHE-11-2018-0251


## Public school directory and current verified coverage
- Public search page: `/schools/`; it reads only active, verified school rows and exposes governorate, directorate, type, source link, and coverage status.
- The page lists all 27 governorates but explicitly marks a governorate as pending when it has no verified records. It does not imply that no schools exist there.
- Current verified records remain 11 schools in Kafr El Sheikh only. Do not publish unverified CSV rows as official directory entries.
- Admin import supports up to 20,000 CSV rows per file; imported records remain unverified until an administrator reviews their official HTTPS source.


## Official national directory fallback
- The Ministry's central information portal publishes a national school-directory search entry at `https://search.emis.gov.eg/`.
- FLOQ links to that official search for all-governorate lookup while keeping its own database restricted to verified records with traceable sources. This avoids copying or republishing an unverified third-party school list.


## Official aggregate school counts by governorate — 2025/2026

The public school directory now displays a separate aggregate count for each of the 27 governorates, sourced from the Ministry of Education's annual statistics book for 2025/2026, Chapter 2, page 3 ("اعداد المدارس والفصول تبع التبعية والموقع – إجمالي عام مديريات"). The sum of the governorate totals is **62,690 schools**, matching the Ministry's published national total. Source PDF:
https://emis.gov.eg/statistics/books/2025-2026/pdf/ch2.pdf

These numbers are **aggregate statistics only**. They do not identify individual schools, provide school codes, or authorize FLOQ to mark a school record as verified. The public UI explicitly separates:
- Ministry aggregate count for the governorate (all pre-university stages).
- Individual school records verified and stored in FLOQ (currently 11, Kafr El Sheikh only).

Do not use aggregate totals as a substitute for a school-name export. Continue importing individual school names only from traceable official records or an approved Ministry/directorate dataset.


## Assiut University course source and review queue

The Assiut faculty record now points to its own official site: https://b.aun.edu.eg/physical_education/. Its official internal bylaws PDF publishes a first-year bachelor's plan with semester-by-semester courses (Article 18): https://b.aun.edu.eg/physical_education/sites/default/files/pdf/firesst.pdf. Ten first-year semester-two courses were added to `institution_courses` with `source_status='needs_review'` and `active=false`. Together with nine earlier first-semester records from the 2024/2025 schedule, Assiut has 19 review-only course records. None are visible as active courses until the current 2026/2027 plan is confirmed by the college.
