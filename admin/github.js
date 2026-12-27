import { UserError } from './levels.js';

const OWNER = 'm3morys23';
const NAME = 'MuckChallengeList';
const BRANCH = 'main';
const API = 'https://api.github.com';
const REPO = `/repos/${OWNER}/${NAME}`;

const dump = (value) => `${JSON.stringify(value, null, 4)}\n`;

export class GitHub {
    #token;

    constructor(token) {
        this.#token = token;
    }

    async #call(path, method = 'GET', body) {
        let response;
        try {
            response = await fetch(API + path, {
                method,
                cache: 'no-store',
                headers: {
                    Accept: 'application/vnd.github+json',
                    Authorization: `Bearer ${this.#token}`,
                },
                body: body && JSON.stringify(body),
            });
        } catch {
            throw new UserError('GitHub에 접속하지 못했습니다. 인터넷 연결을 확인해 주세요.');
        }
        if (response.status === 401) {
            const error = new UserError('관리자 키가 틀렸거나 만료됐습니다.');
            error.badToken = true;
            throw error;
        }
        const data = await response.json().catch(() => ({}));
        if (response.status === 403 || response.status === 404) {
            throw new UserError(
                '이 키로는 리스트를 고칠 수 없습니다. MuckChallengeList 저장소의 Contents 권한이 Read and write인지 확인해 주세요.',
            );
        }
        if (response.status === 422 && /fast forward/i.test(data.message)) {
            throw new UserError('그사이 다른 사람이 리스트를 고쳤습니다. 다시 눌러 주세요.');
        }
        if (!response.ok) {
            throw new UserError(`GitHub 오류 (${response.status}): ${data.message ?? ''}`);
        }
        return data;
    }

    async login() {
        this.user = await this.#call('/user');
    }

    /** 최신 커밋과 그 시점의 레벨 목록. dir은 리스트의 폴더입니다. */
    async read(dir) {
        const query = `query($owner: String!, $name: String!, $ref: String!, $dir: String!) {
            repository(owner: $owner, name: $name) {
                object(expression: $ref) {
                    ... on Commit {
                        oid
                        tree { oid }
                        file(path: $dir) {
                            object {
                                ... on Tree {
                                    entries { name object { ... on Blob { text } } }
                                }
                            }
                        }
                    }
                }
            }
        }`;
        const result = await this.#call('/graphql', 'POST', {
            query,
            variables: { owner: OWNER, name: NAME, ref: BRANCH, dir },
        });
        const commit = result.data?.repository?.object;
        if (!commit) {
            throw new UserError('이 키로는 저장소를 읽을 수 없습니다. 키를 만들 때 MuckChallengeList 저장소를 선택했는지 확인해 주세요.');
        }
        const files = new Map(
            commit.file?.object?.entries?.map((e) => [e.name, e.object?.text]),
        );
        const load = (name) => {
            try {
                return JSON.parse(files.get(`${name}.json`));
            } catch {
                throw new UserError(`${dir}/${name}.json 파일이 없거나 형식이 잘못됐습니다.`);
            }
        };
        return {
            dir,
            commit: commit.oid,
            tree: commit.tree.oid,
            levels: load('_list').map((path) => ({ ...load(path), path })),
            // 운영진은 첫 번째 리스트의 폴더에만 있고 모든 리스트가 함께 쓴다
            editors: files.has('_editors.json') ? load('_editors') : undefined,
        };
    }

    /** 바뀐 파일을 한 번의 커밋으로 저장합니다. 중간에 실패하면 아무것도 바뀌지 않습니다. */
    async save(old, levels, message) {
        const updated = new Date().toISOString();
        const before = new Map(old.levels.map((l) => [l.path, JSON.stringify(l)]));
        const file = (name, content) => ({
            path: `${old.dir}/${name}.json`, mode: '100644', type: 'blob', content: dump(content),
        });
        const entries = [
            file('_list', levels.map((l) => l.path)),
            file('all', { updated, editors: old.editors, levels }),
        ];
        for (const level of levels) {
            if (before.get(level.path) !== JSON.stringify(level)) {
                const { path, ...content } = level;
                entries.push(file(path, content));
            }
            before.delete(level.path);
        }
        for (const path of before.keys()) {
            entries.push({ path: `${old.dir}/${path}.json`, mode: '100644', type: 'blob', sha: null });
        }

        const tree = await this.#call(`${REPO}/git/trees`, 'POST', { base_tree: old.tree, tree: entries });
        // 개인 이메일이 공개 저장소에 남지 않도록 GitHub의 비공개용 주소를 쓴다
        const author = {
            name: this.user.login,
            email: `${this.user.id}+${this.user.login}@users.noreply.github.com`,
        };
        const commit = await this.#call(`${REPO}/git/commits`, 'POST', {
            message, tree: tree.sha, parents: [old.commit], author, committer: author,
        });
        await this.#call(`${REPO}/git/refs/heads/${BRANCH}`, 'PATCH', { sha: commit.sha, force: false });
        return updated;
    }
}

export async function isLive(updated, dir) {
    const response = await fetch(
        `https://raw.githubusercontent.com/${OWNER}/${NAME}/${BRANCH}/${dir}/all.json`,
        { cache: 'no-cache' },
    );
    return Date.parse((await response.json()).updated) >= Date.parse(updated);
}
