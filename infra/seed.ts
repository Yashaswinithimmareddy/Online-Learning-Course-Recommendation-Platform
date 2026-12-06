import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('student123', 10);
  const instructor = await prisma.user.upsert({
    where: { email: 'instructor@learnpulse.dev' },
    update: {},
    create: { email: 'instructor@learnpulse.dev', name: 'Dr. Kavya Rao', password, role: 'INSTRUCTOR' },
  });
  const student = await prisma.user.upsert({
    where: { email: 'asha@learnpulse.dev' },
    update: {},
    create: { email: 'asha@learnpulse.dev', name: 'Asha Reddy', password, role: 'STUDENT' },
  });

  const course = await prisma.course.create({
    data: {
      title: 'Python for Data Engineering',
      subtitle: 'ETL pipelines with pandas and PostgreSQL',
      desc: 'Build reliable batch and streaming ETL pipelines using Python, pandas, SQL, and Docker.',
      level: 'BEGINNER',
      tags: ['python', 'etl', 'data-engineering'],
      authorId: instructor.id,
      skills: {
        connectOrCreate: ['Python', 'SQL', 'Pandas'].map((name) => ({
          where: { name },
          create: { name },
        })),
      },
      lessons: {
        create: [
          { title: 'ETL Architecture Basics', contentMd: '# ETL Basics\nExtract, transform, load.', order: 1, durationS: 420 },
          { title: 'Pandas DataFrames at Scale', contentMd: '# Pandas\nVectorized transforms.', order: 2, durationS: 600 },
        ],
      },
    },
  });

  await prisma.interaction.create({
    data: { userId: student.id, courseId: course.id, event: 'view' },
  });

  console.log('Seeded instructor, student, and sample course:', course.id);
}

main()
  .finally(async () => prisma.$disconnect());
