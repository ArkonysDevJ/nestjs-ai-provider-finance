// src/categories/categories.controller.ts
// [F-ID: SRC-CATEGORIES-CONTROLLER-01]
// @version 1.2.0
// @changelog 1.2.0 — The query is validated by ListCategoriesQueryDto: a `type`
//   other than income or expense is a 400. Before, it was a type of TypeScript
//   only, and any value reached the filter of the query.
// @changelog 1.1.0 — GET /v1/categories?type=income|expense filters
//   to categories valid for that transaction type (plus 'both').
//   Omitting it returns the full catalog, same as before.
// @changelog 1.0.0 — GET /v1/categories. Protected by
//   SupabaseAuthGuard (standard pattern, see guard).

import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { SupabaseAuthGuard } from '../common/guards/supabase-auth.guard.js';
import { CurrentSupabase } from '../common/decorators/supabase-client.decorator.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CategoriesService } from './categories.service.js';
import { Category } from './entities/category.entity.js';
import { ListCategoriesQueryDto } from './dto/list-categories-query.dto.js';

@Controller('categories')
@UseGuards(SupabaseAuthGuard)
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  findAll(
    @CurrentSupabase() supabase: SupabaseClient,
    @Query() query: ListCategoriesQueryDto,
  ): Promise<Category[]> {
    return this.categoriesService.findAll(supabase, query.type);
  }
}
