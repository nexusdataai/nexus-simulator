/**
 * WXCC Simulator Service
 * 
 * Provides methods for interacting with the WXCC Simulator backend API.
 * Supports status checking, task management, seeding, and recording playback.
 * 
 * API Base Path: /api/v1/simulator/
 */

// ============================================================================
// Type Definitions
// ============================================================================

// Enums
export type TaskStatus = 'active' | 'completed' | 'abandoned' | 'transferred';
export type TaskDirection = 'inbound' | 'outbound';
export type ChannelType = 'telephony' | 'chat' | 'email' | 'social';
export type CallType = 'inbound' | 'outbound' | 'callback';

// Task Models
export interface TaskAttributes {
  status: TaskStatus;
  direction: TaskDirection;
  origin: string;
  destination: string;
  queueId?: string;
  queueName?: string;
  agentId?: string;
  agentName?: string;
  wrapUpCode?: string;
  ani?: string;
  dnis?: string;
}

export interface Task {
  id: string;
  taskName: string;
  channelType: ChannelType;
  startTime: string;
  endTime?: string;
  createdTime?: number;
  lastUpdatedTime?: number;
  attributes: TaskAttributes;
}

// Recording Models
export interface RecordingAttributes {
  fileName: string;
  filePath: string;
  startTime: number;
  stopTime: number;
  participants: string[];
  channel1?: string;
  channel2?: string;
  callType: CallType;
}

export interface Recording {
  id: string;
  attributes: RecordingAttributes;
}

export interface TaskRecording {
  taskId: string;
  recording: Recording[];
}

// API Response Models
export interface TasksResponse {
  data: Task[];
  meta?: { totalCount?: number };
  links?: Array<Record<string, string>>;
}

export interface CapturesResponse {
  data: TaskRecording[];
  meta?: Record<string, unknown>;
}

export interface SimulatorStatus {
  enabled: boolean;
  org_id: string;
  bucket: string;
  prefix: string;
  task_count: number;
  recording_count: number;
  last_updated?: string;
  api_base_url?: string;
  webex_connector_url?: string;
  public_origin?: string;
}

export interface HealthResponse {
  status: 'healthy' | 'disabled';
  enabled: boolean;
  bucket_configured: boolean;
  timestamp: string;
}

export interface AdminResponse {
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
  timestamp: string;
}

// Request Models
export interface SeedDataRequest {
  num_tasks: number;
  include_recordings: boolean;
  days_back: number;
  use_current_time?: boolean;
  org_id?: string;
}

export interface GetTasksParams {
  from?: number;
  to?: number;
  orgId?: string;
  channelType?: string;
  pageSize?: number;
}

// Error Types
export interface WXCCSimulatorError {
  message: string;
  type: 'network' | 'auth' | 'config' | 'api' | 'unknown';
  status?: number;
  details?: unknown;
}

// Sample Recording Types
export interface SampleRecording {
  filename: string;
  size: number;
  last_modified: string | null;
  s3_key: string;
}

export interface SampleRecordingsResponse {
  success: boolean;
  message: string;
  recordings: SampleRecording[];
  bucket?: string;
  prefix?: string;
}

export interface SampleRecordingUploadResponse {
  success: boolean;
  message: string;
  filename?: string;
  size?: number;
  s3_key?: string;
  bucket?: string;
}

// ============================================================================
// Configuration Cache
// ============================================================================

interface SimulatorConfig {
  baseUrl: string;
  timeout: number;
  simToken: string;
  orgId: string;
}

export interface ApiVerificationStep {
  id: string;
  label: string;
  ok: boolean;
  detail?: string;
}

let cachedConfig: SimulatorConfig | null = null;
let configLoadPromise: Promise<SimulatorConfig | null> | null = null;

// Default API URL (empty = use nginx proxy to internal backend service)
const DEFAULT_API_URL = '';
const DEFAULT_SIM_TOKEN = 'test-token-12345';
const DEFAULT_ORG_ID = 'sim-org-001';

// API base path for simulator endpoints
const SIMULATOR_API_PATH = '/api/v1/simulator';

// ============================================================================
// WXCC Simulator Service Class
// ============================================================================

class WXCCSimulatorService {
  private serverUrlOverride: string | null = null;

  /**
   * Set a manual override for the server URL
   */
  setServerUrlOverride(url: string | null): void {
    this.serverUrlOverride = url;
    if (url !== null) {
      console.log('🔧 Simulator URL override set:', url);
    } else {
      console.log('🔧 Simulator URL override cleared');
    }
  }

  /**
   * Get the current server URL override
   */
  getServerUrlOverride(): string | null {
    return this.serverUrlOverride;
  }

  /**
   * Load configuration from config.json
   */
  private async loadConfig(): Promise<SimulatorConfig> {
    if (cachedConfig) {
      return cachedConfig;
    }

    if (configLoadPromise) {
      const result = await configLoadPromise;
      if (result) return result;
    }

    configLoadPromise = (async () => {
      try {
        const response = await fetch('/config.json', {
          cache: 'no-store',
          headers: { 'Accept': 'application/json' }
        });

        if (!response.ok) {
          console.warn('⚠️ Failed to fetch config.json for simulator settings');
          return null;
        }

        const config = await response.json();
        
        // Use api.baseUrl - simulator is integrated with the API server
        cachedConfig = {
          baseUrl: config.api?.baseUrl || DEFAULT_API_URL,
          timeout: config.api?.timeout || 30000,
          simToken: config.wxcc?.simToken || DEFAULT_SIM_TOKEN,
          orgId: config.wxcc?.orgId || DEFAULT_ORG_ID,
        };

        console.log('✅ Simulator config loaded:', { baseUrl: cachedConfig.baseUrl });
        return cachedConfig;
      } catch (error) {
        console.error('❌ Error loading simulator config:', error);
        return null;
      }
    })();

    const result = await configLoadPromise;
    if (!result) {
      return {
        baseUrl: DEFAULT_API_URL,
        timeout: 30000,
        simToken: DEFAULT_SIM_TOKEN,
        orgId: DEFAULT_ORG_ID,
      };
    }
    return result;
  }

  /**
   * Get the server URL
   */
  async getServerUrl(): Promise<string> {
    if (this.serverUrlOverride) {
      return this.serverUrlOverride;
    }
    const config = await this.loadConfig();
    return config.baseUrl;
  }

  /**
   * Get the full API URL for a simulator endpoint
   */
  private async getApiUrl(endpoint: string): Promise<string> {
    const serverUrl = await this.getServerUrl();
    return `${serverUrl}${SIMULATOR_API_PATH}${endpoint}`;
  }

  /**
   * Create headers for API requests
   */
  private async createHeaders(includeAuth = false): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (includeAuth) {
      const config = await this.loadConfig();
      if (config.simToken) {
        headers.Authorization = `Bearer ${config.simToken}`;
      }
    }
    return headers;
  }

  clearConfigCache(): void {
    cachedConfig = null;
    configLoadPromise = null;
  }

  /**
   * Handle fetch errors and convert to structured error
   */
  private handleError(error: unknown, context: string): WXCCSimulatorError {
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        return { message: `${context}: Request timed out`, type: 'network' };
      }
      if (error.message.includes('fetch') || error.message.includes('network')) {
        return { message: `${context}: Network error - cannot connect to server`, type: 'network' };
      }
      return { message: `${context}: ${error.message}`, type: 'unknown', details: error };
    }
    return { message: `${context}: Unknown error occurred`, type: 'unknown', details: error };
  }

  // ============================================================================
  // Status & Health Methods
  // ============================================================================

  /**
   * Get simulator status
   * GET /api/v1/simulator/status
   */
  async getStatus(): Promise<SimulatorStatus> {
    const url = await this.getApiUrl('/status');
    const config = await this.loadConfig();
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeout);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: await this.createHeaders(),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.status === 503) {
        throw { message: 'Simulator is disabled on the server', type: 'config', status: 503 } as WXCCSimulatorError;
      }

      if (response.status === 404) {
        throw { 
          message: 'Simulator endpoints not available on this server', 
          type: 'config', 
          status: 404 
        } as WXCCSimulatorError;
      }

      if (!response.ok) {
        throw new Error(`Failed to get status: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data as SimulatorStatus;
    } catch (error) {
      clearTimeout(timeoutId);
      if ((error as WXCCSimulatorError).type === 'config') {
        throw error;
      }
      throw this.handleError(error, 'Get status failed');
    }
  }

  /**
   * Health check
   * GET /api/v1/simulator/health
   */
  async healthCheck(): Promise<HealthResponse> {
    const url = await this.getApiUrl('/health');
    const config = await this.loadConfig();
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeout);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Health check failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data as HealthResponse;
    } catch (error) {
      clearTimeout(timeoutId);
      throw this.handleError(error, 'Health check failed');
    }
  }

  // ============================================================================
  // Task Methods
  // ============================================================================

  /**
   * Get tasks from the simulator
   * GET /api/v1/simulator/tasks
   */
  async getTasks(params: GetTasksParams = {}): Promise<TasksResponse> {
    const config = await this.loadConfig();
    
    // Build query params
    const queryParams = new URLSearchParams();
    if (params.orgId) queryParams.set('orgId', params.orgId);
    if (params.channelType) queryParams.set('channelType', params.channelType);
    if (params.pageSize) queryParams.set('pageSize', String(params.pageSize));
    if (params.from !== undefined) queryParams.set('from', String(params.from));
    if (params.to !== undefined) queryParams.set('to', String(params.to));

    const queryString = queryParams.toString();
    const url = await this.getApiUrl(`/tasks${queryString ? `?${queryString}` : ''}`);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeout);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: await this.createHeaders(),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.status === 401) {
        throw { message: 'Authentication failed', type: 'auth', status: 401 } as WXCCSimulatorError;
      }

      if (response.status === 503) {
        throw { message: 'Simulator is disabled', type: 'config', status: 503 } as WXCCSimulatorError;
      }

      if (!response.ok) {
        throw new Error(`Failed to get tasks: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data as TasksResponse;
    } catch (error) {
      clearTimeout(timeoutId);
      if ((error as WXCCSimulatorError).type) {
        throw error;
      }
      throw this.handleError(error, 'Get tasks failed');
    }
  }

  /**
   * Get recordings for task IDs
   * POST /api/v1/simulator/captures/query
   */
  async getCaptures(taskIds: string[]): Promise<CapturesResponse> {
    const url = await this.getApiUrl('/captures/query');
    const config = await this.loadConfig();
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeout);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: await this.createHeaders(true),
        body: JSON.stringify({ query: { taskIds } }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.status === 401) {
        throw { message: 'Authentication failed', type: 'auth', status: 401 } as WXCCSimulatorError;
      }

      if (!response.ok) {
        throw new Error(`Failed to get captures: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data as CapturesResponse;
    } catch (error) {
      clearTimeout(timeoutId);
      if ((error as WXCCSimulatorError).type) {
        throw error;
      }
      throw this.handleError(error, 'Get captures failed');
    }
  }

  // ============================================================================
  // Admin Operations
  // ============================================================================

  /**
   * Seed simulator with sample data
   * POST /api/v1/simulator/seed
   */
  async seedData(request: SeedDataRequest): Promise<AdminResponse> {
    const url = await this.getApiUrl('/seed');
    
    const controller = new AbortController();
    // Longer timeout for seeding (2 minutes)
    const timeoutId = setTimeout(() => controller.abort(), 120000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: await this.createHeaders(),
        body: JSON.stringify(request),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.status === 503) {
        throw { message: 'Simulator is disabled', type: 'config', status: 503 } as WXCCSimulatorError;
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `Seed failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data as AdminResponse;
    } catch (error) {
      clearTimeout(timeoutId);
      if ((error as WXCCSimulatorError).type) {
        throw error;
      }
      throw this.handleError(error, 'Seed data failed');
    }
  }

  /**
   * Reset all simulator data
   * POST /api/v1/simulator/reset
   */
  async resetData(): Promise<AdminResponse> {
    const url = await this.getApiUrl('/reset');
    const config = await this.loadConfig();
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeout);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: await this.createHeaders(),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.status === 503) {
        throw { message: 'Simulator is disabled', type: 'config', status: 503 } as WXCCSimulatorError;
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `Reset failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data as AdminResponse;
    } catch (error) {
      clearTimeout(timeoutId);
      if ((error as WXCCSimulatorError).type) {
        throw error;
      }
      throw this.handleError(error, 'Reset data failed');
    }
  }

  // ============================================================================
  // Recording Methods
  // ============================================================================

  /**
   * Get the URL for streaming a recording
   * GET /api/v1/simulator/recordings/{id}
   */
  async getRecordingUrl(recordingId: string): Promise<string> {
    return this.getApiUrl(`/recordings/${recordingId}`);
  }

  /**
   * Get a presigned URL for direct S3 download
   * GET /api/v1/simulator/recordings/{id}/url
   */
  async getRecordingPresignedUrl(recordingId: string): Promise<string> {
    const url = await this.getApiUrl(`/recordings/${recordingId}/url`);
    const config = await this.loadConfig();
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeout);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: await this.createHeaders(true),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Failed to get presigned URL: ${response.status}`);
      }

      const data = await response.json();
      return data.url;
    } catch (error) {
      clearTimeout(timeoutId);
      throw this.handleError(error, 'Get recording URL failed');
    }
  }

  // ============================================================================
  // Sample Recordings Management
  // ============================================================================

  /**
   * List sample recordings available for the simulator
   * GET /api/v1/simulator/sample-recordings
   */
  async listSampleRecordings(): Promise<SampleRecordingsResponse> {
    const url = await this.getApiUrl('/sample-recordings');
    const config = await this.loadConfig();
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeout);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: await this.createHeaders(),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to list sample recordings: ${response.status} - ${errorText}`);
      }

      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      throw this.handleError(error, 'List sample recordings failed');
    }
  }

  /**
   * Upload a sample recording file
   * POST /api/v1/simulator/sample-recordings
   */
  async uploadSampleRecording(file: File): Promise<SampleRecordingUploadResponse> {
    const url = await this.getApiUrl('/sample-recordings');
    
    const controller = new AbortController();
    // Use longer timeout for file uploads (2 minutes)
    const timeoutId = setTimeout(() => controller.abort(), 120000);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(url, {
        method: 'POST',
        // Don't set Content-Type header - let browser set it with boundary for FormData
        body: formData,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to upload sample recording: ${response.status} - ${errorText}`);
      }

      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      throw this.handleError(error, 'Upload sample recording failed');
    }
  }

  /**
   * Delete a sample recording file
   * DELETE /api/v1/simulator/sample-recordings/{filename}
   */
  async deleteSampleRecording(filename: string): Promise<{ success: boolean; message: string }> {
    const url = await this.getApiUrl(`/sample-recordings/${encodeURIComponent(filename)}`);
    const config = await this.loadConfig();
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeout);

    try {
      const response = await fetch(url, {
        method: 'DELETE',
        headers: await this.createHeaders(),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to delete sample recording: ${response.status} - ${errorText}`);
      }

      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      throw this.handleError(error, 'Delete sample recording failed');
    }
  }

  /**
   * Ordered API verification checklist (health → status → seed → tasks → captures).
   */
  async runApiVerification(options?: { seedTasks?: number }): Promise<ApiVerificationStep[]> {
    const steps: ApiVerificationStep[] = [];
    const seedCount = options?.seedTasks ?? 2;

    try {
      const health = await this.healthCheck();
      steps.push({
        id: 'health',
        label: 'GET /health',
        ok: health.status === 'healthy' || health.enabled === true,
        detail: health.status,
      });
    } catch (e) {
      steps.push({ id: 'health', label: 'GET /health', ok: false, detail: String(e) });
      return steps;
    }

    try {
      const status = await this.getStatus();
      steps.push({
        id: 'status',
        label: 'GET /status',
        ok: status.enabled !== false,
        detail: `${status.task_count ?? 0} tasks`,
      });
    } catch (e) {
      steps.push({ id: 'status', label: 'GET /status', ok: false, detail: String(e) });
      return steps;
    }

    try {
      await this.resetData();
      await this.seedData({
        num_tasks: seedCount,
        include_recordings: true,
        days_back: 1,
        use_current_time: true,
      });
      steps.push({ id: 'seed', label: 'POST /seed', ok: true, detail: `${seedCount} tasks` });
    } catch (e) {
      steps.push({ id: 'seed', label: 'POST /seed', ok: false, detail: String(e) });
      return steps;
    }

    try {
      const tasks = await this.getTasks({ pageSize: 50 });
      const count = tasks.data?.length ?? 0;
      steps.push({
        id: 'tasks',
        label: 'GET /tasks',
        ok: count >= seedCount,
        detail: `${count} returned`,
      });
      if (count > 0 && tasks.data![0].id) {
        const caps = await this.getCaptures([tasks.data![0].id]);
        const recs = caps.data?.[0]?.recording?.length ?? 0;
        steps.push({
          id: 'captures',
          label: 'POST /captures/query',
          ok: recs > 0,
          detail: `${recs} recording(s)`,
        });
      } else {
        steps.push({ id: 'captures', label: 'POST /captures/query', ok: false, detail: 'no tasks' });
      }
    } catch (e) {
      steps.push({ id: 'tasks', label: 'GET /tasks', ok: false, detail: String(e) });
    }

    const statusForUrls = await this.getStatus().catch(() => null);
    const webexBase =
      statusForUrls?.webex_connector_url ||
      (() => {
        const origin = statusForUrls?.public_origin;
        if (origin) return `${origin}/api/v1/webex`;
        return '';
      })();

    if (webexBase) {
      try {
        const ex = await fetch(`${webexBase}/oauth/exchange-code`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            authorization_code: 'sim-auth-code',
            client_id: 'sim-ui',
            client_secret: 'sim-ui',
            org_id: (await this.loadConfig()).orgId,
            redirect_uri: 'https://localhost/callback',
          }),
        });
        steps.push({
          id: 'webex-exchange',
          label: 'POST /webex/oauth/exchange-code',
          ok: ex.ok,
          detail: ex.ok ? 'connected' : `HTTP ${ex.status}`,
        });
      } catch (e) {
        steps.push({
          id: 'webex-exchange',
          label: 'POST /webex/oauth/exchange-code',
          ok: false,
          detail: String(e),
        });
      }

      try {
        const diag = await fetch(`${webexBase}/diagnostics`, { method: 'POST' });
        const body = await diag.json();
        steps.push({
          id: 'webex-diagnostics',
          label: 'POST /webex/diagnostics',
          ok: diag.ok && body.connected === true,
          detail: `tasks=${body.task_count ?? '?'}`,
        });
      } catch (e) {
        steps.push({
          id: 'webex-diagnostics',
          label: 'POST /webex/diagnostics',
          ok: false,
          detail: String(e),
        });
      }

      try {
        const search = await fetch(`${webexBase}/calls/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ page: 1, page_size: 10 }),
        });
        const body = await search.json();
        const rows = body.data?.length ?? 0;
        steps.push({
          id: 'webex-search',
          label: 'POST /webex/calls/search',
          ok: search.ok && rows >= seedCount,
          detail: `${rows} call(s)`,
        });
      } catch (e) {
        steps.push({
          id: 'webex-search',
          label: 'POST /webex/calls/search',
          ok: false,
          detail: String(e),
        });
      }
    }

    return steps;
  }
}

// Export singleton instance
export const wxccSimulatorService = new WXCCSimulatorService();
export default wxccSimulatorService;
