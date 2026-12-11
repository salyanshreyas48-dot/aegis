/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export async function authorizedFetch(
  url: string,
  activeUser: any,
  options: RequestInit = {}
): Promise<Response> {
  const getToken = async (forceRefresh = false) =>
    activeUser.uid.startsWith('demo-') ? 'demo-token-123' : await activeUser.getIdToken(forceRefresh);

  let token = await getToken(false);
  let res = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401 && !activeUser.uid.startsWith('demo-')) {
    token = await getToken(true);
    res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
  }

  return res;
}

export async function fetchModulesCatalog(activeUser: any): Promise<any[]> {
  const res = await authorizedFetch('/api/modules', activeUser);
  if (!res.ok) {
    throw new Error(`Unable to verify session with server (${res.status}).`);
  }
  const modData = await res.json();
  return Array.isArray(modData) ? modData : [];
}

export async function evaluateScenarioApi(
  activeUser: any,
  payload: {
    scamType: string;
    scenarioPrompt: string;
    userAnswer: string;
    scenarioKey?: string;
    userCategory: 'student' | 'senior';
  }
): Promise<any> {
  const res = await authorizedFetch('/api/ai/evaluate-scenario', activeUser, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`AI evaluation failed (${res.status}). Please retry.`);
  }
  return await res.json();
}

export async function generateDailyChallengeApi(
  activeUser: any,
  payload: {
    completedTopics: string[];
    userCategory: 'student' | 'senior';
    seenScenarioKeys: string[];
    seenTitles: string[];
    preferredDifficulty: string;
  }
): Promise<any> {
  const res = await authorizedFetch('/api/ai/generate-daily-challenge', activeUser, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Unable to generate daily challenge (${res.status}). Please retry.`);
  }
  return await res.json();
}

export async function generateWeeklyChallengeApi(
  activeUser: any,
  payload: {
    completedTopics: string[];
    userCategory: 'student' | 'senior';
    seenScenarioKeys: string[];
    seenTitles: string[];
    weekId: string;
  }
): Promise<any> {
  const res = await authorizedFetch('/api/ai/generate-weekly-challenge', activeUser, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Unable to generate weekly challenge (${res.status}). Please retry.`);
  }
  return await res.json();
}

export async function evaluateChallengeApi(
  activeUser: any,
  payload: {
    challengeType: 'daily' | 'weekly';
    scenarioKey?: string;
    scenarioTitle: string;
    scamType: string;
    scenarioPrompt: string;
    redFlags: string[];
    correctAction: string;
    userResponses: string[];
    userCategory: 'student' | 'senior';
  }
): Promise<any> {
  const res = await authorizedFetch('/api/ai/evaluate-challenge', activeUser, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error || `Challenge evaluation failed (${res.status}). Please retry.`);
  }
  return await res.json();
}
