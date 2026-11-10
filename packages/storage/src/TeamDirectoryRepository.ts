import type { SchoolRecord, TeamMember, TeamRecord } from '@quiz/contracts';
import { deterministicShuffle } from '@quiz/domain';
import type { SqliteEventStore } from './SqliteEventStore';

const SAFE_PALETTE = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#06B6D4',
  '#F97316',
  '#14B8A6',
];
const SHAPES: TeamRecord['shapeName'][] = [
  'CIRCLE',
  'TRIANGLE',
  'SQUARE',
  'DIAMOND',
  'HEXAGON',
  'STAR',
  'SHIELD',
  'OCTAGON',
];

export interface RegisterTeamInput {
  id?: string;
  quizId: string;
  name: string;
  schoolName: string;
  district?: string;
  state?: string;
  members: TeamMember[];
  contactTeacher?: string;
  contactPhone?: string;
  contactEmail?: string;
  buzzerNumber?: number;
  status?: TeamRecord['status'];
  registrationSource?: TeamRecord['registrationSource'];
  notes?: string;
}

/**
 * School Directory & Team Registration Repository (FR-D-001..013, EC-16, EC-17).
 */
export class TeamDirectoryRepository {
  private readonly store: SqliteEventStore;
  private regCounter = 1000;

  constructor(store: SqliteEventStore) {
    this.store = store;
  }

  public resolveOrCreateSchool(params: {
    schoolName: string;
    district?: string;
    state?: string;
  }): SchoolRecord {
    const db = this.store.getRawDatabase();
    const cleanName = params.schoolName.trim();
    const allSchools = db.prepare(`SELECT * FROM schools`).all() as Array<Record<string, any>>;

    for (const s of allSchools) {
      const aliases: string[] = JSON.parse(String(s.aliases_json));
      if (
        String(s.name).toLowerCase() === cleanName.toLowerCase() ||
        aliases.some((a) => a.toLowerCase() === cleanName.toLowerCase())
      ) {
        return {
          id: String(s.id),
          name: String(s.name),
          district: String(s.district),
          state: String(s.state),
          aliases,
        };
      }
    }

    const schoolId = `sch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const district = params.district?.trim() || 'Parbhani';
    const state = params.state?.trim() || 'Maharashtra';
    db.prepare(
      `INSERT INTO schools (id, name, district, state, aliases_json) VALUES (?, ?, ?, ?, '[]')`
    ).run(schoolId, cleanName, district, state);

    return {
      id: schoolId,
      name: cleanName,
      district,
      state,
      aliases: [],
    };
  }

  public registerTeam(input: RegisterTeamInput): TeamRecord {
    const db = this.store.getRawDatabase();
    const existingTeams = this.listTeamsForQuiz(input.quizId);

    if (input.members.length < 1 || input.members.length > 6) {
      throw new Error('Team must have between 1 and 6 members (FR-D-013).');
    }

    // EC-16: Duplicate team name within the same quiz
    if (
      existingTeams.some(
        (t) => t.id !== input.id && (t.name || t.teamName || '').toLowerCase() === input.name.trim().toLowerCase()
      )
    ) {
      throw new Error(`ERR_DUPLICATE_TEAM_NAME: Team '${input.name}' already exists in this quiz.`);
    }

    const usedBuzzerNumbers = new Set(existingTeams.map((t) => t.buzzerNumber));
    let assignedBuzzer = input.buzzerNumber;
    if (assignedBuzzer !== undefined) {
      // EC-17: Two teams with the same buzzer number blocked at save
      if (usedBuzzerNumbers.has(assignedBuzzer)) {
        throw new Error(
          `ERR_DUPLICATE_BUZZER_NUMBER: Buzzer #${assignedBuzzer} is already assigned (EC-17).`
        );
      }
    } else {
      assignedBuzzer = 1;
      while (usedBuzzerNumbers.has(assignedBuzzer)) {
        assignedBuzzer++;
      }
    }

    const school = this.resolveOrCreateSchool({
      schoolName: input.schoolName,
      district: input.district,
      state: input.state,
    });

    const idx = existingTeams.length;
    const teamId = input.id ?? `team-${idx + 1}-${Date.now()}`;
    const regNo = `REG-${++this.regCounter}`;
    const colorHex = SAFE_PALETTE[idx % SAFE_PALETTE.length];
    const shapeName = SHAPES[idx % SHAPES.length];
    const nowIso = new Date().toISOString();

    db.prepare(
      `INSERT INTO teams (
        id, quiz_id, school_id, school_name, district, state, name,
        members_json, contact_teacher, contact_phone, contact_email,
        registration_no, buzzer_number, color_hex, shape_name, status,
        source, registered_on_iso, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      teamId,
      input.quizId,
      school.id,
      school.name,
      school.district ?? null,
      school.state ?? null,
      input.name.trim(),
      JSON.stringify(input.members),
      input.contactTeacher ?? null,
      input.contactPhone ?? null,
      input.contactEmail ?? null,
      regNo,
      assignedBuzzer,
      colorHex,
      shapeName ?? 'CIRCLE',
      input.status ?? 'REGISTERED',
      input.registrationSource ?? 'PHONE',
      nowIso,
      input.notes ?? null
    );

    return {
      id: teamId,
      quizId: input.quizId,
      schoolId: school.id,
      schoolName: school.name,
      district: school.district,
      state: school.state,
      name: input.name.trim(),
      teamName: input.name.trim(),
      members: input.members,
      contactTeacher: input.contactTeacher,
      contactPhone: input.contactPhone,
      contactEmail: input.contactEmail,
      registrationNumber: regNo,
      buzzerNumber: assignedBuzzer,
      colorHex,
      shapeName: shapeName ?? 'CIRCLE',
      status: input.status ?? 'REGISTERED',
      registrationSource: input.registrationSource ?? 'PHONE',
      registeredOnIso: nowIso,
      notes: input.notes,
    };
  }

  public listTeamsForQuiz(quizId: string): TeamRecord[] {
    const db = this.store.getRawDatabase();
    const rows = db
      .prepare(`SELECT * FROM teams WHERE quiz_id = ? ORDER BY buzzer_number ASC`)
      .all(quizId) as Array<Record<string, any>>;

    return rows.map((r) => ({
      id: String(r.id),
      quizId: String(r.quiz_id),
      schoolId: String(r.school_id),
      schoolName: String(r.school_name),
      district: r.district ? String(r.district) : undefined,
      state: r.state ? String(r.state) : undefined,
      name: String(r.name),
      teamName: String(r.name),
      members: JSON.parse(String(r.members_json)),
      contactTeacher: r.contact_teacher ? String(r.contact_teacher) : undefined,
      contactPhone: r.contact_phone ? String(r.contact_phone) : undefined,
      contactEmail: r.contact_email ? String(r.contact_email) : undefined,
      registrationNumber: String(r.registration_no),
      buzzerNumber: Number(r.buzzer_number),
      colorHex: String(r.color_hex),
      shapeName: r.shape_name,
      status: r.status,
      registrationSource: r.source,
      registeredOnIso: String(r.registered_on_iso),
      notes: r.notes ? String(r.notes) : undefined,
    }));
  }

  public executeSeededDraw(quizId: string, seed: string): string[] {
    const checkedInOrReg = this.listTeamsForQuiz(quizId).filter(
      (t) => t.status === 'CHECKED_IN' || t.status === 'CONFIRMED' || t.status === 'REGISTERED' || t.status === 'ACTIVE'
    );
    return deterministicShuffle(
      checkedInOrReg.map((t) => t.id),
      seed
    );
  }
}
