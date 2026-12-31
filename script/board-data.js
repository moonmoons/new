/* Shared JSON schema and validation for browser storage and local file API. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BoardData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const categories = Object.freeze(['프로젝트 문의', '기술 문의', '기타']);
  const MAX_POSTS = 200;
  const MAX_BYTES = 3 * 1024 * 1024;
  const makeEmpty = () => ({ version: 1, revision: 0, posts: [] });
  function field(value, limit, label, optional = false) {
    if (typeof value !== 'string') throw new Error(label + ' 형식이 올바르지 않습니다.');
    const text = value.trim();
    if ((!optional && !text) || text.length > limit) throw new Error(label + '을(를) 확인해 주세요.');
    return text;
  }
  function date(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value) || !Number.isFinite(Date.parse(value))) {
      throw new Error('날짜 형식이 올바르지 않습니다.');
    }
    return new Date(value).toISOString();
  }
  function normalizeRecord(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('게시글 형식이 올바르지 않습니다.');
    const id = field(raw.id, 100, '게시글 ID');
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error('게시글 ID가 올바르지 않습니다.');
    if (!categories.includes(raw.category)) throw new Error('문의 유형이 올바르지 않습니다.');
    const createdAt = date(raw.createdAt);
    const updatedAt = date(raw.updatedAt || raw.createdAt);
    if (Date.parse(updatedAt) < Date.parse(createdAt)) throw new Error('수정일이 등록일보다 빠릅니다.');
    return {
      id, category: raw.category, title: field(raw.title, 100, '제목'),
      author: field(raw.author, 30, '작성자'), content: field(raw.content, 2000, '내용'),
      createdAt, updatedAt
    };
  }
  function normalizeDocument(raw) {
    if (!raw || raw.version !== 1 || !Number.isSafeInteger(raw.revision) || raw.revision < 0 ||
        !Array.isArray(raw.posts) || raw.posts.length > MAX_POSTS) throw new Error('지원하는 JSON 게시판 파일 형식이 아닙니다.');
    const posts = raw.posts.map(normalizeRecord);
    if (new Set(posts.map(p => p.id)).size !== posts.length) throw new Error('중복된 게시글 ID가 있습니다.');
    return { version: 1, revision: raw.revision, posts };
  }
  function seed() {
    return { version: 1, revision: 0, posts: [
      { id: 'sample-2', category: '기술 문의', title: 'Vue 게시판은 어떻게 저장하나요?', author: '예시', content: '브라우저 저장 또는 JSON 파일 내보내기 기능을 확인해 보세요. 로컬 파일 서버에서는 JSON 파일에 직접 저장됩니다.', createdAt: '2026-12-31T03:00:00.000Z', updatedAt: '2026-12-31T03:00:00.000Z' },
      { id: 'sample-1', category: '프로젝트 문의', title: '프로젝트 협업 문의 (예시)', author: '예시', content: '이 글은 포트폴리오 기능을 보여 주기 위한 예시입니다. 실제 문의가 접수된 것은 아닙니다.', createdAt: '2026-12-31T02:00:00.000Z', updatedAt: '2026-12-31T02:00:00.000Z' }
    ] };
  }
  return Object.freeze({ categories, MAX_POSTS, MAX_BYTES, normalizeDocument, normalizeRecord, seed, makeEmpty });
});
