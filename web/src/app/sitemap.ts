import type { MetadataRoute } from "next";
import { getBills } from "@/features/bills/server/loaders/get-bills";
import { BUDGET_QUESTION_CATEGORIES } from "@/features/budget/shared/constants/budget-question-categories";
import { getColumns } from "@/features/columns/server/loaders/get-columns";
import { toColumnIsoDate } from "@/features/columns/shared/utils/format-column-date";
import { findPublishedGeneralQuestionCategoryReferences } from "@/features/general-questions/server/repositories/general-question-repository";
import { LEARN_LESSONS } from "@/features/learn/shared/learn-lessons";
import { env } from "@/lib/env";
import { routes } from "@/lib/routes";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = env.webUrl.replace(/\/+$/, "");

  const [bills, generalQuestionCategories] = await Promise.all([
    getBills(),
    findPublishedGeneralQuestionCategoryReferences(),
  ]);

  const billUrls = bills.map((bill) => ({
    url: `${baseUrl}${routes.billDetail(bill.id)}`,
    lastModified: new Date(bill.updated_at),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));
  const navigationUrls = [
    routes.bills(),
    routes.budget(),
    routes.councilors(),
    routes.committees(),
    routes.learn(),
    routes.columns(),
    routes.publicComments(),
  ].map((pathname) => ({
    url: `${baseUrl}${pathname}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));
  const learnLessonUrls = LEARN_LESSONS.map((lesson) => ({
    url: `${baseUrl}${routes.learnLesson(lesson.slug)}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));
  const columnUrls = getColumns().map((column) => ({
    url: `${baseUrl}${routes.columnDetail(column.slug)}`,
    lastModified: new Date(toColumnIsoDate(column.updated)),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));
  const budgetQuestionCategoryUrls = BUDGET_QUESTION_CATEGORIES.map(
    (category) => ({
      url: `${baseUrl}${routes.budgetQuestionCategory(category.slug)}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })
  );
  const generalQuestionCategoryUrls = generalQuestionCategories.map(
    (category) => ({
      url: `${baseUrl}${routes.generalQuestionCategory(
        category.year,
        category.categoryId,
        category.sessionKey
      )}`,
      lastModified: new Date(category.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })
  );

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: 1,
    },
    ...navigationUrls,
    ...learnLessonUrls,
    ...columnUrls,
    ...budgetQuestionCategoryUrls,
    ...generalQuestionCategoryUrls,
    ...billUrls,
  ];
}
