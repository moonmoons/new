/* Vue 3 Options API: local browser demo + same-origin local JSON file server. */
(() => {
  'use strict';
  const schema = window.BoardData;
  const STORAGE_KEY = 'moonmoons.vue-inquiries.v1';
  const API = './api/inquiries';
  const PAGE_SIZE = 8;
  let app = null;
  function createId() {
    return window.crypto?.randomUUID?.() || ('post-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  }
  function blankForm() { return { category: schema.categories[0], author: '', title: '', content: '' }; }
  async function fetchDocument(options = {}) {
    const response = await fetch(API, { cache: 'no-store', ...options });
    if (!response.ok) {
      let message = '서버 저장 오류 (' + response.status + ')';
      try { message = (await response.json()).error || message; } catch {}
      throw new Error(message);
    }
    return schema.normalizeDocument(await response.json());
  }
  const component = {
    data() {
      return {
        loading: true, mode: 'browser', storageBlocked: false, doc: schema.makeEmpty(),
        categories: schema.categories, busy: false, status: '', isError: false,
        screen: 'list', selectedId: null, editingId: null, query: '', categoryFilter: '',
        page: 1, form: blankForm()
      };
    },
    computed: {
      posts() { return [...this.doc.posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)); },
      filtered() {
        const term = this.query.toLocaleLowerCase('ko');
        return this.posts.filter(p => (!this.categoryFilter || p.category === this.categoryFilter) &&
          (!term || [p.title, p.author, p.content].some(t => t.toLocaleLowerCase('ko').includes(term))));
      },
      pageCount() { return Math.max(1, Math.ceil(this.filtered.length / PAGE_SIZE)); },
      paged() { return this.filtered.slice((this.page - 1) * PAGE_SIZE, this.page * PAGE_SIZE); },
      selected() { return this.doc.posts.find(p => p.id === this.selectedId) || null; }
    },
    watch: {
      query() { this.page = 1; }, categoryFilter() { this.page = 1; },
      pageCount(value) { if (this.page > value) this.page = value; }
    },
    async mounted() {
      try {
        // Static GitHub Pages mode never calls a server or exposes credentials.
        if (['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) {
          try {
            const response = await fetch(API, { cache: 'no-store' });
            if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
              this.mode = 'file';
              this.doc = schema.normalizeDocument(await response.json());
              return;
            }
            if (response.status !== 404 && response.status !== 405 && !response.ok) {
              this.mode = 'file'; throw new Error('로컬 파일 서버 응답 오류: ' + response.status);
            }
          } catch (error) {
            if (this.mode === 'file') throw error;
            // An ordinary static development server may not expose the API.
          }
        }
        const raw = localStorage.getItem(STORAGE_KEY);
        this.doc = raw ? schema.normalizeDocument(JSON.parse(raw)) : schema.seed();
      } catch (error) {
        this.storageBlocked = true;
        this.notice('저장된 데이터를 읽을 수 없습니다. 유효한 JSON 파일을 불러오거나 페이지를 다시 열어 주세요. ' + error.message, true);
      } finally { this.loading = false; }
    },
    methods: {
      formatDate(value) {
        return new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(new Date(value));
      },
      notice(text, error = false) { this.status = text; this.isError = error; },
      async save(posts, success) {
        this.busy = true;
        try {
          const next = schema.normalizeDocument({ version: 1, revision: this.doc.revision, posts });
          if (this.mode === 'file') {
            this.doc = await fetchDocument({
              method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next)
            });
          } else {
            // Avoid silently overwriting changes made by another tab.
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw && !this.storageBlocked && schema.normalizeDocument(JSON.parse(raw)).revision !== this.doc.revision) {
              throw new Error('다른 탭에서 변경되었습니다. 새로고침한 뒤 다시 시도해 주세요.');
            }
            const saved = { ...next, revision: next.revision + 1 };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
            this.doc = saved;
          }
          this.storageBlocked = false;
          this.notice(success);
          return true;
        } catch (error) {
          this.notice('저장하지 못했습니다. ' + error.message, true);
          return false;
        } finally { this.busy = false; }
      },
      openCreate() {
        this.editingId = null; this.form = blankForm(); this.screen = 'form'; this.notice('');
      },
      openDetail(id) { this.selectedId = id; this.screen = 'detail'; this.notice(''); },
      backToList() { this.selectedId = null; this.editingId = null; this.screen = 'list'; this.notice(''); },
      openEdit() {
        if (!this.selected) return;
        const { category, author, title, content, id } = this.selected;
        this.form = { category, author, title, content }; this.editingId = id; this.screen = 'form'; this.notice('');
      },
      cancelForm() {
        if (this.editingId && this.selected) this.openDetail(this.selectedId);
        else this.backToList();
      },
      async submit() {
        if (this.busy || this.storageBlocked) return;
        try {
          const existing = this.doc.posts.find(p => p.id === this.editingId);
          const now = new Date().toISOString();
          const record = schema.normalizeRecord({
            ...this.form, id: existing?.id || createId(),
            createdAt: existing?.createdAt || now, updatedAt: now
          });
          const posts = existing ? this.doc.posts.map(p => p.id === record.id ? record : p) : [record, ...this.doc.posts];
          if (await this.save(posts, existing ? '게시글을 수정했습니다.' : '게시글을 등록했습니다.')) {
            this.selectedId = record.id; this.editingId = null; this.screen = 'detail'; this.page = 1;
          }
        } catch (error) { this.notice(error.message, true); }
      },
      async removeSelected() {
        if (this.busy || this.storageBlocked || !this.selected || !confirm('이 게시글을 삭제할까요?')) return;
        if (await this.save(this.doc.posts.filter(p => p.id !== this.selectedId), '게시글을 삭제했습니다.')) {
          this.selectedId = null; this.screen = 'list';
        }
      },
      exportFile() {
        const blob = new Blob([JSON.stringify(this.doc, null, 2) + '\n'], { type: 'application/json;charset=utf-8' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.href = url; link.download = 'inquiries-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.notice('JSON 파일 다운로드를 시작했습니다.');
      },
      async importFile(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file || this.busy) return;
        try {
          if (file.size > schema.MAX_BYTES) throw new Error('파일은 3 MB 이하이어야 합니다.');
          const imported = schema.normalizeDocument(JSON.parse(await file.text()));
          if (!confirm('현재 게시글을 가져온 JSON 파일로 교체할까요?')) return;
          // Server-side blocked mode requires recovery of the file rather than blind overwrite.
          if (this.storageBlocked && this.mode === 'file') throw new Error('로컬 서버를 복구한 뒤 다시 실행해 주세요.');
          if (await this.save(imported.posts, 'JSON 파일을 불러왔습니다.')) {
            this.screen = 'list'; this.selectedId = null; this.editingId = null; this.query = ''; this.categoryFilter = ''; this.page = 1;
          }
        } catch (error) { this.notice('불러오지 못했습니다. ' + error.message, true); }
      }
    }
  };
  window.InquiryBoard = {
    mount(container) {
      const target = container.querySelector('#vue-inquiry-board');
      if (!target) return;
      if (!window.Vue || !schema) {
        target.textContent = 'Vue 게시판을 불러오지 못했습니다. 페이지를 새로고침해 주세요.';
        return;
      }
      app = Vue.createApp(component);
      app.mount(target);
    },
    unmount() { if (app) { app.unmount(); app = null; } }
  };
})();
