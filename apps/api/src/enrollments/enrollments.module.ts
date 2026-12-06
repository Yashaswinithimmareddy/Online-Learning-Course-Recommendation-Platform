import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsArray, IsInt, IsString, Min } from 'class-validator';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.module';
import { JwtAuthGuard } from '../auth/auth.module';

export class EnrollDto {
  @IsString()
  courseId!: string;
}

export class UpdateProgressDto {
  @IsString()
  enrollmentId!: string;

  @IsString()
  lessonId!: string;

  @IsInt()
  @Min(0)
  secondsWatched!: number;
}

export class SubmitQuizDto {
  @IsArray()
  answers!: number[];
}

@Injectable()
export class EnrollmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async enroll(userId: string, courseId: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    const enrollment = await this.prisma.enrollment.upsert({
      where: { userId_courseId: { userId, courseId } },
      update: {},
      create: { userId, courseId, status: 'ACTIVE' },
      include: { progress: true, course: { include: { lessons: true } } },
    });

    await this.prisma.interaction.create({
      data: { userId, courseId, event: 'enroll' },
    });

    return enrollment;
  }

  async myEnrollments(userId: string) {
    return this.prisma.enrollment.findMany({
      where: { userId },
      include: {
        course: { include: { skills: true, lessons: { orderBy: { order: 'asc' } } } },
        progress: true,
      },
      orderBy: { startedAt: 'desc' },
    });
  }

  async updateProgress(userId: string, dto: UpdateProgressDto) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: dto.enrollmentId },
      include: { course: { include: { lessons: true } } },
    });
    if (!enrollment || enrollment.userId !== userId) {
      throw new NotFoundException('Enrollment not found');
    }
    const lesson = enrollment.course.lessons.find((l) => l.id === dto.lessonId);
    if (!lesson) throw new NotFoundException('Lesson not found');

    const completed = dto.secondsWatched >= Math.floor(lesson.durationS * 0.9);
    const progress = await this.prisma.progress.upsert({
      where: {
        enrollmentId_lessonId: { enrollmentId: dto.enrollmentId, lessonId: dto.lessonId },
      },
      update: {
        secondsWatched: dto.secondsWatched,
        completed: completed || undefined,
      },
      create: {
        enrollmentId: dto.enrollmentId,
        lessonId: dto.lessonId,
        secondsWatched: dto.secondsWatched,
        completed,
      },
    });

    await this.prisma.interaction.create({
      data: {
        userId,
        courseId: enrollment.courseId,
        event: completed ? 'finish_lesson' : 'start_lesson',
        meta: { lessonId: dto.lessonId, secondsWatched: dto.secondsWatched },
      },
    });

    return { progress, completed };
  }

  async submitQuiz(userId: string, quizId: string, dto: SubmitQuizDto) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId } });
    if (!quiz) throw new NotFoundException('Quiz not found');
    const items = quiz.items as Array<{ q: string; options: string[]; answerIndex: number }>;
    const correct = items.reduce(
      (acc, item, idx) => (dto.answers[idx] === item.answerIndex ? acc + 1 : acc),
      0,
    );
    const scorePct = items.length > 0 ? Math.round((correct / items.length) * 100) : 0;
    const passed = scorePct >= quiz.passPct;

    const attempt = await this.prisma.quizAttempt.create({
      data: { quizId, userId, scorePct, passed },
    });

    let certificate: any = null;
    if (passed) {
      await this.prisma.interaction.create({
        data: { userId, courseId: quiz.courseId, event: 'quiz_pass', meta: { scorePct } },
      });
      const enrollment = await this.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId: quiz.courseId } },
        include: { progress: true, course: { include: { lessons: true } } },
      });
      if (enrollment) {
        const allDone =
          enrollment.course.lessons.length > 0 &&
          enrollment.course.lessons.every((l) =>
            enrollment.progress.some((p) => p.lessonId === l.id && p.completed),
          );
        if (allDone) {
          await this.prisma.enrollment.update({
            where: { id: enrollment.id },
            data: { status: 'COMPLETED', completedAt: new Date() },
          });
          const code = `CERT-${randomBytes(4).toString('hex').toUpperCase()}`;
          certificate = await this.prisma.certificate.upsert({
            where: { userId_courseId: { userId, courseId: quiz.courseId } },
            update: {},
            create: { userId, courseId: quiz.courseId, code },
          });
        }
      }
    }

    return { attempt, scorePct, passed, certificate };
  }

  async myCertificates(userId: string) {
    return this.prisma.certificate.findMany({
      where: { userId },
      include: { course: { select: { id: true, title: true, level: true } } },
      orderBy: { issuedAt: 'desc' },
    });
  }
}

@Controller()
@UseGuards(JwtAuthGuard)
export class EnrollmentsController {
  constructor(private readonly enrollments: EnrollmentsService) {}

  @Post('enrollments')
  enroll(@Req() req: any, @Body() dto: EnrollDto) {
    return this.enrollments.enroll(req.user.sub, dto.courseId);
  }

  @Get('enrollments/me')
  mine(@Req() req: any) {
    return this.enrollments.myEnrollments(req.user.sub);
  }

  @Post('progress')
  updateProgress(@Req() req: any, @Body() dto: UpdateProgressDto) {
    return this.enrollments.updateProgress(req.user.sub, dto);
  }

  @Post('quizzes/:id/attempt')
  submitQuiz(@Req() req: any, @Param('id') id: string, @Body() dto: SubmitQuizDto) {
    return this.enrollments.submitQuiz(req.user.sub, id, dto);
  }

  @Get('certificates/me')
  myCertificates(@Req() req: any) {
    return this.enrollments.myCertificates(req.user.sub);
  }
}

@Module({
  controllers: [EnrollmentsController],
  providers: [EnrollmentsService],
})
export class EnrollmentsModule {}
