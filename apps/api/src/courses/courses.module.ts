import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsArray, IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { PrismaService } from '../prisma/prisma.module';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.module';
import { SearchModule, SearchService } from '../search/search.module';

export class CreateCourseDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  subtitle?: string;

  @IsString()
  desc!: string;

  @IsOptional()
  @IsEnum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'])
  level?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

  @IsOptional()
  @IsArray()
  skills?: string[];

  @IsOptional()
  @IsArray()
  tags?: string[];

  @IsOptional()
  @IsString()
  thumbUrl?: string;
}

export class CreateLessonDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  videoUrl?: string;

  @IsString()
  contentMd!: string;

  @IsInt()
  @Min(1)
  order!: number;

  @IsInt()
  @Min(1)
  durationS!: number;
}

export class CreateRatingDto {
  @IsInt()
  @Min(1)
  @Max(5)
  stars!: number;

  @IsOptional()
  @IsString()
  comment?: string;
}

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly search: SearchService,
  ) {}

  async list() {
    const courses = await this.prisma.course.findMany({
      include: {
        skills: true,
        author: { select: { id: true, name: true } },
        lessons: { orderBy: { order: 'asc' }, select: { id: true, title: true, order: true, durationS: true } },
        ratings: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return courses.map((c) => ({
      ...c,
      skills: c.skills.map((s) => s.name),
      avgRating:
        c.ratings.length > 0
          ? Number((c.ratings.reduce((sum, r) => sum + r.stars, 0) / c.ratings.length).toFixed(2))
          : 0,
      ratingsCount: c.ratings.length,
    }));
  }

  async getById(id: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: {
        skills: true,
        author: { select: { id: true, name: true } },
        lessons: { orderBy: { order: 'asc' } },
        quizzes: true,
        ratings: { include: { user: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!course) throw new NotFoundException('Course not found');
    return {
      ...course,
      skills: course.skills.map((s) => s.name),
      avgRating:
        course.ratings.length > 0
          ? Number((course.ratings.reduce((sum, r) => sum + r.stars, 0) / course.ratings.length).toFixed(2))
          : 0,
    };
  }

  async create(authorId: string, dto: CreateCourseDto) {
    const skillConnect = (dto.skills ?? []).map((name) => ({
      where: { name },
      create: { name },
    }));
    const created = await this.prisma.course.create({
      data: {
        title: dto.title,
        subtitle: dto.subtitle,
        desc: dto.desc,
        level: (dto.level as any) ?? 'BEGINNER',
        tags: dto.tags ?? [],
        thumbUrl: dto.thumbUrl,
        authorId,
        skills: { connectOrCreate: skillConnect },
      },
      include: { skills: true },
    });
    await this.search.syncCourse(created.id);
    return created;
  }

  async addLesson(courseId: string, dto: CreateLessonDto) {
    return this.prisma.lesson.create({
      data: {
        courseId,
        title: dto.title,
        videoUrl: dto.videoUrl,
        contentMd: dto.contentMd,
        order: dto.order,
        durationS: dto.durationS,
      },
    });
  }

  async rateCourse(userId: string, courseId: string, dto: CreateRatingDto) {
    const rating = await this.prisma.rating.upsert({
      where: { userId_courseId: { userId, courseId } },
      update: { stars: dto.stars, comment: dto.comment },
      create: { userId, courseId, stars: dto.stars, comment: dto.comment },
    });
    await this.prisma.interaction.create({
      data: { userId, courseId, event: 'rate', meta: { stars: dto.stars } },
    });
    await this.search.syncCourse(courseId);
    return rating;
  }

  async toggleWishlist(userId: string, courseId: string) {
    const existing = await this.prisma.wishlist.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (existing) {
      await this.prisma.wishlist.delete({ where: { id: existing.id } });
      return { wishlisted: false };
    }
    await this.prisma.wishlist.create({ data: { userId, courseId } });
    await this.prisma.interaction.create({
      data: { userId, courseId, event: 'wishlist' },
    });
    return { wishlisted: true };
  }
}

@Controller('courses')
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  @Get()
  list() {
    return this.courses.list();
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.courses.getById(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('INSTRUCTOR', 'ADMIN')
  create(@Req() req: any, @Body() dto: CreateCourseDto) {
    return this.courses.create(req.user.sub, dto);
  }

  @Post(':id/lessons')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('INSTRUCTOR', 'ADMIN')
  addLesson(@Param('id') id: string, @Body() dto: CreateLessonDto) {
    return this.courses.addLesson(id, dto);
  }

  @Post(':id/ratings')
  @UseGuards(JwtAuthGuard)
  rate(@Req() req: any, @Param('id') id: string, @Body() dto: CreateRatingDto) {
    return this.courses.rateCourse(req.user.sub, id, dto);
  }

  @Post(':id/wishlist')
  @UseGuards(JwtAuthGuard)
  wishlist(@Req() req: any, @Param('id') id: string) {
    return this.courses.toggleWishlist(req.user.sub, id);
  }

  @Delete(':id/wishlist')
  @UseGuards(JwtAuthGuard)
  removeWishlist(@Req() req: any, @Param('id') id: string) {
    return this.courses.toggleWishlist(req.user.sub, id);
  }
}

@Module({
  imports: [SearchModule],
  controllers: [CoursesController],
  providers: [CoursesService],
  exports: [CoursesService],
})
export class CoursesModule {}
