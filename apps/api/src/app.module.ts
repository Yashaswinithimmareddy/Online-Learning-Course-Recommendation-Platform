import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CoursesModule } from './courses/courses.module';
import { SearchModule } from './search/search.module';
import { EnrollmentsModule } from './enrollments/enrollments.module';
import { InteractionsModule } from './interactions/interactions.module';
import { AnalyticsModule } from './analytics/analytics.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    CoursesModule,
    SearchModule,
    EnrollmentsModule,
    InteractionsModule,
    AnalyticsModule,
  ],
})
export class AppModule {}
