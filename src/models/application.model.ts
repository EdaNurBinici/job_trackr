import { pool } from '../config/database';
import { Application, CreateApplicationDTO, UpdateApplicationDTO, ApplicationFilters, PaginatedResult } from '../types';
export class ApplicationModel {
  static async create(userId: string, data: CreateApplicationDTO): Promise<Application> {
    const query = `
      INSERT INTO applications (
        user_id, company_name, position, status, application_date, location, job_description, notes, source_link, reminder_date, cv_file_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING 
        id, 
        user_id AS "userId", 
        company_name AS "companyName", 
        position, 
        status, 
        application_date AS "applicationDate", 
        location,
        job_description AS "jobDescription",
        notes, 
        source_link AS "sourceLink", 
        reminder_date AS "reminderDate", 
        created_at AS "createdAt", 
        updated_at AS "updatedAt",
        cv_file_id AS "cvFileId",
        (SELECT file_name FROM cv_files WHERE cv_files.id = applications.cv_file_id) AS "cvFileName"
    `;
    const values = [
      userId,
      data.companyName,
      data.position,
      data.status,
      data.applicationDate,
      data.location || null,
      data.jobDescription || null,
      data.notes || null,
      data.sourceLink || null,
      data.reminderDate || null,
      data.cvFileId || null
    ];
    const result = await pool.query(query, values);
    return result.rows[0];
  }
  static async findById(userId: string, applicationId: string): Promise<Application | null> {
    const query = `
      SELECT 
        id, 
        user_id AS "userId", 
        company_name AS "companyName", 
        position, 
        status, 
        application_date AS "applicationDate", 
        location,
        job_description AS "jobDescription",
        notes, 
        source_link AS "sourceLink", 
        reminder_date AS "reminderDate", 
        created_at AS "createdAt", 
        updated_at AS "updatedAt",
        cv_file_id AS "cvFileId",
        (SELECT file_name FROM cv_files WHERE cv_files.id = applications.cv_file_id) AS "cvFileName"
      FROM applications
      WHERE id = $1 AND user_id = $2
    `;
    const result = await pool.query(query, [applicationId, userId]);
    return result.rows[0] || null;
  }
  static async findAll(userId: string, filters?: ApplicationFilters): Promise<PaginatedResult<Application>> {
    const conditions: string[] = ['user_id = $1'];
    const values: any[] = [userId];
    let paramCount = 2;
    if (filters?.search) {
      const escapedSearch = filters.search.replace(/[%_]/g, '\\$&');
      conditions.push(`(company_name ILIKE $${paramCount} OR position ILIKE $${paramCount})`);
      values.push(`%${escapedSearch}%`);
      paramCount++;
    }
    if (filters?.status) {
      conditions.push(`status = $${paramCount}`);
      values.push(filters.status);
      paramCount++;
    }
    if (filters?.dateFrom) {
      conditions.push(`application_date >= $${paramCount}`);
      values.push(filters.dateFrom);
      paramCount++;
    }
    if (filters?.dateTo) {
      conditions.push(`application_date <= $${paramCount}`);
      values.push(filters.dateTo);
      paramCount++;
    }
    const whereClause = conditions.join(' AND ');
    const countQuery = `SELECT COUNT(*) as count FROM applications WHERE ${whereClause}`;
    const countResult = await pool.query(countQuery, values);
    const total = parseInt(countResult.rows[0].count, 10);
    const sortBy = filters?.sortBy || 'application_date';
    const sortOrder = filters?.sortOrder || 'desc';
    const sortClause = `ORDER BY ${this.mapSortField(sortBy)} ${sortOrder.toUpperCase()}`;
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    const offset = (page - 1) * pageSize;
    const dataQuery = `
      SELECT 
        id, 
        user_id AS "userId", 
        company_name AS "companyName", 
        position, 
        status, 
        application_date AS "applicationDate", 
        location,
        job_description AS "jobDescription",
        notes, 
        source_link AS "sourceLink", 
        reminder_date AS "reminderDate", 
        created_at AS "createdAt", 
        updated_at AS "updatedAt",
        cv_file_id AS "cvFileId",
        (SELECT file_name FROM cv_files WHERE cv_files.id = applications.cv_file_id) AS "cvFileName"
      FROM applications
      WHERE ${whereClause}
      ${sortClause}
      LIMIT $${paramCount} OFFSET $${paramCount + 1}
    `;
    const dataResult = await pool.query(dataQuery, [...values, pageSize, offset]);
    return {
      data: dataResult.rows,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    };
  }
  static async update(userId: string, applicationId: string, data: UpdateApplicationDTO): Promise<Application | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;
    if (data.companyName !== undefined) {
      fields.push(`company_name = $${paramCount++}`);
      values.push(data.companyName);
    }
    if (data.position !== undefined) {
      fields.push(`position = $${paramCount++}`);
      values.push(data.position);
    }
    if (data.status !== undefined) {
      fields.push(`status = $${paramCount++}`);
      values.push(data.status);
    }
    if (data.applicationDate !== undefined) {
      fields.push(`application_date = $${paramCount++}`);
      values.push(data.applicationDate);
    }
    if (data.location !== undefined) {
      fields.push(`location = $${paramCount++}`);
      values.push(data.location);
    }
    if (data.jobDescription !== undefined) {
      fields.push(`job_description = $${paramCount++}`);
      values.push(data.jobDescription);
    }
    if (data.notes !== undefined) {
      fields.push(`notes = $${paramCount++}`);
      values.push(data.notes);
    }
    if (data.sourceLink !== undefined) {
      fields.push(`source_link = $${paramCount++}`);
      values.push(data.sourceLink);
    }
    if (data.reminderDate !== undefined) {
      fields.push(`reminder_date = $${paramCount++}`);
      values.push(data.reminderDate);
    }
    if (data.cvFileId !== undefined) {
      fields.push(`cv_file_id = $${paramCount++}`);
      values.push(data.cvFileId || null);
    }

    if (fields.length === 0) {
      return this.findById(userId, applicationId);
    }
    fields.push(`updated_at = NOW()`);
    values.push(applicationId, userId);
    const query = `
      UPDATE applications
      SET ${fields.join(', ')}
      WHERE id = $${paramCount++} AND user_id = $${paramCount++}
      RETURNING 
        id, 
        user_id AS "userId", 
        company_name AS "companyName", 
        position, 
        status, 
        application_date AS "applicationDate", 
        location,
        job_description AS "jobDescription",
        notes, 
        source_link AS "sourceLink", 
        reminder_date AS "reminderDate", 
        created_at AS "createdAt", 
        updated_at AS "updatedAt",
        cv_file_id AS "cvFileId",
        (SELECT file_name FROM cv_files WHERE cv_files.id = applications.cv_file_id) AS "cvFileName"
    `;
    const result = await pool.query(query, values);
    return result.rows[0] || null;
  }
  static async delete(userId: string, applicationId: string): Promise<boolean> {
    const query = `DELETE FROM applications WHERE id = $1 AND user_id = $2`;
    const result = await pool.query(query, [applicationId, userId]);
    return result.rowCount !== null && result.rowCount > 0;
  }
  static async deleteWithClient(client: any, userId: string, applicationId: string): Promise<boolean> {
    const query = `DELETE FROM applications WHERE id = $1 AND user_id = $2`;
    const result = await client.query(query, [applicationId, userId]);
    return result.rowCount !== null && result.rowCount > 0;
  }
  static async updateStatus(userId: string, applicationId: string, status: string): Promise<Application | null> {
    const query = `
      UPDATE applications
      SET status = $1, updated_at = NOW()
      WHERE id = $2 AND user_id = $3
      RETURNING 
        id, 
        user_id AS "userId", 
        company_name AS "companyName", 
        position, 
        status, 
        application_date AS "applicationDate", 
        location,
        job_description AS "jobDescription",
        notes, 
        source_link AS "sourceLink", 
        reminder_date AS "reminderDate", 
        created_at AS "createdAt", 
        updated_at AS "updatedAt",
        cv_file_id AS "cvFileId",
        (SELECT file_name FROM cv_files WHERE cv_files.id = applications.cv_file_id) AS "cvFileName"
    `;
    const result = await pool.query(query, [status, applicationId, userId]);
    return result.rows[0] || null;
  }
  static async countByUser(userId: string): Promise<number> {
    const query = `SELECT COUNT(*) as count FROM applications WHERE user_id = $1`;
    const result = await pool.query(query, [userId]);
    return parseInt(result.rows[0].count, 10);
  }
  static async countByUserAndStatus(userId: string, status: string): Promise<number> {
    const query = `SELECT COUNT(*) as count FROM applications WHERE user_id = $1 AND status = $2`;
    const result = await pool.query(query, [userId, status]);
    return parseInt(result.rows[0].count, 10);
  }
  static async getRecentByUser(userId: string, days: number): Promise<Application[]> {
    const query = `
      SELECT 
        id, 
        user_id AS "userId", 
        company_name AS "companyName", 
        position, 
        status, 
        application_date AS "applicationDate", 
        notes, 
        source_link AS "sourceLink", 
        reminder_date AS "reminderDate", 
        created_at AS "createdAt", 
        updated_at AS "updatedAt",
        cv_file_id AS "cvFileId",
        (SELECT file_name FROM cv_files WHERE cv_files.id = applications.cv_file_id) AS "cvFileName"
      FROM applications
      WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '1 day' * $2
      ORDER BY created_at DESC
    `;
    const result = await pool.query(query, [userId, days]);
    return result.rows;
  }
  private static mapSortField(field: string): string {
    const fieldMap: Record<string, string> = {
      companyName: 'company_name',
      applicationDate: 'application_date',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      sourceLink: 'source_link',
      reminderDate: 'reminder_date'
    };
    return fieldMap[field] || field;
  }
}
