import bcrypt from 'bcrypt';
import { disconnectPrisma, prisma } from '../src/config/prisma.js';

async function main() {
  const passwordHash = await bcrypt.hash('Edvance@2026', 12);

  // 1. Admin User (email stored lowercase so Zod toLowerCase() login matches)
  const existingMixedCaseAdmin = await prisma.user.findUnique({
    where: { email: 'mentorAdmin@gmail.com' },
  });
  if (existingMixedCaseAdmin) {
    await prisma.user.update({
      where: { id: existingMixedCaseAdmin.id },
      data: { email: 'mentoradmin@gmail.com', passwordHash },
    });
  }

  const admin = await prisma.user.upsert({
    where: { email: 'mentoradmin@gmail.com' },
    update: { passwordHash, isActive: true },
    create: {
      email: 'mentoradmin@gmail.com',
      passwordHash,
      fullName: 'Rajeshwar Rao',
      role: 'ADMIN',
      isActive: true,
    },
  });

  // 2. Approved Mentor (Ananya Deshmukh)
  let mentor1User = await prisma.user.findUnique({
    where: { email: 'ananya.deshmukh@edvance.edu' },
    include: { mentorProfile: { include: { batch: true } } },
  });

  if (!mentor1User) {
    mentor1User = await prisma.user.create({
      data: {
        email: 'ananya.deshmukh@edvance.edu',
        passwordHash,
        fullName: 'Ananya Deshmukh',
        role: 'MENTOR',
        isActive: true,
        mentorProfile: {
          create: {
            employeeId: 'EMP042',
            phone: '9876543210',
            qualification: 'M.Tech in Computer Science',
            college: 'Indian Institute of Technology Bombay',
            yearsOfExperience: 6.5,
            linkedinUrl: 'https://linkedin.com/in/ananyadeshmukh',
            skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'System Design'],
            bio: 'Senior full-stack engineer specializing in scalable React architectures and distributed Node.js services.',
            approvalStatus: 'APPROVED',
            isActive: true,
            application: {
              create: {
                status: 'APPROVED',
                reviewedAt: new Date(),
                history: {
                  create: {
                    decision: 'APPROVED',
                    reviewedById: admin.id,
                  },
                },
              },
            },
            batch: {
              create: {
                name: 'Full-Stack 2026-A',
                description: 'Full-Stack Engineering Cohort 2026-A',
                isActive: true,
              },
            },
          },
        },
      },
      include: { mentorProfile: { include: { batch: true } } },
    });
  }

  // 3. Pending Mentor Application (Karthik Subramanian)
  const pendingMentorExists = await prisma.user.findUnique({
    where: { email: 'karthik.s@edvance.edu' },
  });

  if (!pendingMentorExists) {
    await prisma.user.create({
      data: {
        email: 'karthik.s@edvance.edu',
        passwordHash,
        fullName: 'Karthik Subramanian',
        role: 'MENTOR',
        isActive: true,
        mentorProfile: {
          create: {
            employeeId: 'EMP043',
            phone: '9811155678',
            qualification: 'B.Tech in Information Technology',
            college: 'NIT Trichy',
            yearsOfExperience: 5.0,
            linkedinUrl: 'https://linkedin.com/in/karthiksubramanian',
            skills: ['Java', 'Spring Boot', 'Microservices', 'PostgreSQL', 'Docker'],
            bio: 'Backend architect focused on high-throughput Java & Spring Boot microservices.',
            approvalStatus: 'PENDING',
            isActive: true,
            application: {
              create: {
                status: 'PENDING',
              },
            },
          },
        },
      },
    });
  }

  const mentorProfile = mentor1User.mentorProfile;
  const batch = mentorProfile.batch;

  // 4. Students & Associations
  const seedStudents = [
    {
      email: 'aarav.patel@student.edvance.edu',
      fullName: 'Aarav Patel',
      phone: '9819010011',
      college: 'NIT Surathkal',
      degree: 'B.Tech',
      branch: 'Computer Science',
      graduationYear: 2027,
      skills: ['React', 'TypeScript', 'SQL'],
    },
    {
      email: 'sneha.reddy@student.edvance.edu',
      fullName: 'Sneha Reddy',
      phone: '9849020022',
      college: 'RV College of Engineering',
      degree: 'B.Tech',
      branch: 'Information Science',
      graduationYear: 2026,
      skills: ['React', 'JavaScript', 'Node.js'],
    },
    {
      email: 'kabir.verma@student.edvance.edu',
      fullName: 'Kabir Verma',
      phone: '9765030033',
      college: 'VIT Vellore',
      degree: 'B.Tech',
      branch: 'Computer Science',
      graduationYear: 2027,
      skills: ['JavaScript', 'Node.js', 'PostgreSQL'],
    },
  ];

  const associations = [];
  for (const s of seedStudents) {
    let u = await prisma.user.findUnique({
      where: { email: s.email },
      include: { studentProfile: true },
    });
    if (!u) {
      u = await prisma.user.create({
        data: {
          email: s.email,
          passwordHash,
          fullName: s.fullName,
          role: 'STUDENT',
          isActive: true,
          studentProfile: {
            create: {
              phone: s.phone,
              college: s.college,
              degree: s.degree,
              branch: s.branch,
              graduationYear: s.graduationYear,
              skills: s.skills,
            },
          },
        },
        include: { studentProfile: true },
      });
    }

    let assoc = await prisma.mentorStudentAssociation.findFirst({
      where: { mentorId: mentorProfile.id, studentId: u.studentProfile.id, status: 'ACTIVE' },
    });
    if (!assoc) {
      assoc = await prisma.mentorStudentAssociation.create({
        data: {
          mentorId: mentorProfile.id,
          studentId: u.studentProfile.id,
          batchId: batch.id,
          status: 'ACTIVE',
        },
      });
    }
    associations.push({ user: u, studentProfile: u.studentProfile, assoc });
  }

  // 5. Learning Path Template
  let template = await prisma.learningPathTemplate.findFirst({
    where: { mentorId: mentorProfile.id },
    include: { phases: { include: { topics: true }, orderBy: { sortOrder: 'asc' } } },
  });

  if (!template) {
    template = await prisma.learningPathTemplate.create({
      data: {
        mentorId: mentorProfile.id,
        name: 'Full Stack Development — JavaScript',
        domain: 'Full Stack Development - JavaScript',
        difficulty: 'INTERMEDIATE',
        estimatedDuration: '16 Weeks',
        description:
          'Structured curriculum covering modern JavaScript, React frontend architecture, Node.js REST APIs, PostgreSQL, and production deployment.',
        learningObjectives:
          'Build and deploy production-ready full-stack web applications with RESTful backends, relational databases, and automated testing.',
        status: 'ACTIVE',
        phases: {
          create: [
            {
              title: 'Phase 1: Programming Fundamentals',
              estimatedDuration: '3 Weeks',
              sortOrder: 1,
              topics: {
                create: [
                  {
                    title: 'JavaScript Basics, Variables & Data Types',
                    subtopics: 'let/const, primitive types, lexical scope',
                    resourceLabel: 'MDN JS Guide',
                    resourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide',
                    estimatedHrs: '4 hrs',
                    sortOrder: 1,
                  },
                  {
                    title: 'ES6+ Concepts & Async Programming',
                    subtopics: 'Promises, async/await, ES modules',
                    resourceLabel: 'Async JS Reference',
                    resourceUrl: 'https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Asynchronous',
                    estimatedHrs: '5 hrs',
                    sortOrder: 2,
                  },
                ],
              },
            },
            {
              title: 'Phase 2: Frontend Development',
              estimatedDuration: '4 Weeks',
              sortOrder: 2,
              topics: {
                create: [
                  {
                    title: 'React Fundamentals & State Management',
                    subtopics: 'Hooks, component composition, React Router',
                    resourceLabel: 'React Docs',
                    resourceUrl: 'https://react.dev/learn/managing-state',
                    estimatedHrs: '12 hrs',
                    sortOrder: 1,
                  },
                ],
              },
            },
            {
              title: 'Phase 3: Backend Development',
              estimatedDuration: '4 Weeks',
              sortOrder: 3,
              topics: {
                create: [
                  {
                    title: 'Node.js, Express.js & REST APIs',
                    subtopics: 'Routing, middleware, validation, HTTP patterns',
                    resourceLabel: 'Express Guide',
                    resourceUrl: 'https://expressjs.com',
                    estimatedHrs: '10 hrs',
                    sortOrder: 1,
                  },
                ],
              },
            },
          ],
        },
      },
      include: { phases: { include: { topics: true }, orderBy: { sortOrder: 'asc' } } },
    });
  }

  // 6. Assign StudentLearningPath + WeeklyTask + Submission for Aarav Patel
  const aarav = associations[0];
  const existingPath = await prisma.studentLearningPath.findFirst({
    where: { associationId: aarav.assoc.id, status: 'ACTIVE' },
  });

  if (!existingPath) {
    const sp = await prisma.studentLearningPath.create({
      data: {
        associationId: aarav.assoc.id,
        templateId: template.id,
        name: template.name,
        domain: template.domain,
        difficulty: template.difficulty,
        startDate: new Date('2026-12-04T00:00:00Z'),
        status: 'ACTIVE',
        progressPct: 66.67,
        phases: {
          create: template.phases.map((ph, idx) => ({
            title: ph.title,
            estimatedDuration: ph.estimatedDuration,
            sortOrder: ph.sortOrder,
            status: idx === 0 ? 'COMPLETED' : idx === 1 ? 'IN_PROGRESS' : 'NOT_STARTED',
            completedAt: idx === 0 ? new Date('2026-12-15T00:00:00Z') : null,
            topics: {
              create: ph.topics.map((tp) => ({
                title: tp.title,
                subtopics: tp.subtopics,
                resourceLabel: tp.resourceLabel,
                resourceUrl: tp.resourceUrl,
                estimatedHrs: tp.estimatedHrs,
                sortOrder: tp.sortOrder,
                status: idx === 0 ? 'COMPLETED' : 'NOT_STARTED',
                completedAt: idx === 0 ? new Date('2026-12-15T00:00:00Z') : null,
              })),
            },
          })),
        },
      },
    });

    const task = await prisma.weeklyTask.create({
      data: {
        associationId: aarav.assoc.id,
        studentPathId: sp.id,
        title: 'Build a Todo Application with State Persistence',
        description:
          'Implement add, edit, toggle-complete, and filter controls using modular React components.',
        weekNumber: 3,
        difficulty: 'INTERMEDIATE',
        assignedDate: new Date('2026-12-18T00:00:00Z'),
        dueDate: new Date('2026-12-30T00:00:00Z'),
        submissionType: 'GITHUB_URL',
        status: 'PENDING_REVIEW',
        submission: {
          create: {
            currentVersion: 1,
            status: 'PENDING_REVIEW',
            versions: {
              create: {
                versionNumber: 1,
                summary: 'Completed Todo application with React hooks and localStorage sync.',
                repoUrl: 'https://github.com/aarav-patel/edvance-todo-app',
                studentNotes: 'Added unit tests for the filter reducer.',
              },
            },
          },
        },
      },
    });

    await prisma.academicActivityHistory.createMany({
      data: [
        {
          associationId: aarav.assoc.id,
          actorId: mentor1User.id,
          activityType: 'PATH_ASSIGNED',
          title: `Learning Path Assigned — ${template.name}`,
          weekNumber: 1,
        },
        {
          associationId: aarav.assoc.id,
          actorId: mentor1User.id,
          activityType: 'TASK_ASSIGNED',
          title: `Task Assigned — ${task.title}`,
          weekNumber: 3,
        },
        {
          associationId: aarav.assoc.id,
          actorId: aarav.user.id,
          activityType: 'TASK_SUBMITTED',
          title: `Task Submitted (Version 1) — ${task.title}`,
          weekNumber: 3,
        },
      ],
    });
  }

  // 7. Learning Resource
  const existingResource = await prisma.learningResource.findFirst({
    where: { mentorId: mentorProfile.id },
  });
  if (!existingResource) {
    await prisma.learningResource.createMany({
      data: [
        {
          mentorId: mentorProfile.id,
          title: 'MDN JavaScript Guide',
          category: 'Documentation',
          domain: 'Full Stack — JavaScript',
          resourceType: 'DOCUMENTATION',
          externalUrl: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide',
        },
        {
          mentorId: mentorProfile.id,
          title: 'React State Management Docs',
          category: 'Documentation',
          domain: 'Full Stack — JavaScript',
          resourceType: 'DOCUMENTATION',
          externalUrl: 'https://react.dev/learn/managing-state',
        },
      ],
    });
  }

  console.info('Edvance PostgreSQL seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectPrisma();
  });
