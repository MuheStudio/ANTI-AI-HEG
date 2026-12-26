'use strict';

const ENGINE_META = {
  options: [
    [
      ['role', '我正在做什么', 'My role'],
      [
        ['read', '人类只读公开材料（非爬虫采集）', 'Human read public materials only (no scraping)'],
        ['receive', '只接收，不再对外提供', 'Receive only, no onward provision'],
        ['consult', '仅阅读或用工具咨询本许可条文 (§11.4)', 'Read or consult tools on this license text only (§11.4)'],
        ['use', '使用、开发、整合或训练', 'Use, develop, integrate or train'],
        ['publish', '发布文件、模型或运营服务', 'Provide files, models or services']
      ]
    ],
    [
      ['purpose', '训练目的与对象', 'Training purpose and beneficiary'],
      [
        ['ordinary', '一般使用、推理、独立评测或云平台无关客户负载', 'Ordinary use, inference, independent tests or unrelated cloud workload'],
        ['own', '独立训练（非受禁主体，或已满30日公开纠偏主体）', 'Independent training (non-restricted or post-30-day cured party)'],
        ['tool', '独立训练，仅用受管通用训练框架代码', 'Independent training using covered general training code only'],
        ['target', '受禁集团训练、代训、转供合成训练语料或明知协助', 'Restricted Group/proxy training, synthetic training data for Group, or knowing aid'],
        ['mixed', '含受禁训练实质目的的准备或混合评测', 'Preparation or mixed evaluation for prohibited training'],
        ['unclear', '委托、受益、行为触发状态或数据去向未查清', 'Mandate, beneficiary, §2.1 conduct status or data flow unclear'],
        ['accident', '独立训练意外混入受管样本，尚未消除', 'Unresolved accidental covered sample in independent training']
      ]
    ],
    [
      ['route', '向受禁集团服务提交受管内容（含中转）', 'Sending covered content to Restricted Group services'],
      [
        ['off', '不提交、纯本地离线，或走非受禁独立服务', 'No submission, local offline, or non-restricted provider'],
        ['zero', '已核实全链路不训练且绝对零内容留存', 'Verified no training and absolute zero content retention'],
        ['limited', '已核实不训练，仅按 Core §4.2 限期隔离留存', 'Verified no training and only Core §4.2 isolated retention'],
        ['store', '存在其他留存或允许训练/改进', 'Other retention or training/improvement permitted'],
        ['unknown', '条款、功能、ZDR 例外或路由未核清', 'Terms, feature, ZDR exceptions or route unverified']
      ]
    ],
    [
      ['resultKind', '工具与输出类型（人类日常非训练输出）', 'Tools and output kind (non-training output)'],
      [
        ['none', '无此操作', 'None'],
        ['editor', '受管编辑器保存或自动保存独立文件', 'Covered editor saves or autosaves independent files'],
        ['compiler', '受管编译器编译独立程序', 'Covered compiler builds independent program'],
        ['chat', '受管模型、前端或上下文生成日常独立回答', 'Ordinary independent reply via covered model, UI or context'],
        ['copy', '输出实质复制或改编受管受保护表达', 'Output reproduces or adapts covered protected expression'],
        ['maybe', '是否复现受保护表达或用于蒸馏不确定', 'Reproduction or distillation use uncertain']
      ]
    ],
    [
      ['handoff', '仅针对上述输出的对外交付', 'External delivery of that output only'],
      [
        ['none', '不另行对外交付', 'No separate external delivery'],
        ['public', '普通公开展示（文章、图像等）', 'Ordinary public display (article, image, etc.)'],
        ['single', '定向单发（含邮件、消息或单件交付）', 'Send separately (including messages or attachments)'],
        ['bulk', '批量输出或合成语料包提供', 'Supply bulk outputs or synthetic corpus bundle']
      ]
    ],
    [
      ['rights', '相关权属、底座公开性与交付权限', 'Relevant ownership, base openness and authority'],
      [
        ['ok', '实际拥有或获授权，有能力合法履行全部义务', 'Actual authority and public-base requirements secured'],
        ['no', '上游、客户、隐私或闭源限制（或非实际权利人）阻止履行', 'Upstream, client, privacy, closed-base or authority conflict'],
        ['unknown', '贡献者权属、平台条款或底座条件尚未核实', 'Contributor rights, platform terms or base terms unverified']
      ]
    ],
    [
      ['consent', '所需事前主动确认 (§8.2)', 'Required affirmative assent (§8.2)'],
      [
        ['no', '未取得或不确定', 'Missing or uncertain'],
        ['yes', '已按本分型、主体与范围有效取得', 'Validly obtained for this edition, party and scope']
      ]
    ],
    [
      ['ready', '声明、源码、可修改权重等必要材料', 'Notices, source, modifiable weights and required files'],
      [
        ['no', '尚未备齐', 'Not yet complete'],
        ['yes', '已全部备齐且接收者/用户可直接取得', 'Complete and directly accessible to recipients/users']
      ]
    ]
  ],
  ticks: [
    ['integrate', '将受管代码整合成统一程序 (§5.1)', 'Integrate covered code into one unified program (§5.1)'],
    ['api', '仅通过通用 API 连接独立远端模型 (§6.4)', 'Connect an independent remote model via generic API (§6.4)'],
    ['processor', '仅委托符合 §4.4 的保密受托处理', 'Qualifying §4.4 confidential processing only'],
    ['source', '发布受管源码、Git 仓库或源码归档', 'Publish covered source, Git repo or source archive'],
    ['binary', '分发受管软件二进制或开放外部软件网络服务', 'Distribute covered binaries or serve software externally'],
    ['paper', '公开展示受管文章、论文或图像', 'Publicly display covered article, paper or image'],
    ['internal', '向同一法人内部提供受管模型服务', 'Offer covered model service within same legal entity'],
    ['model', '对外提供受管模型能力（含推理 API 或转供）', 'Serve a covered model externally (including API or resale)'],
    ['weights', '提供受管完整权重、检查点或已合并模型', 'Provide covered full weights, checkpoints or merged model'],
    ['adapter', '仅提供受管的可分离适配器（依赖公开底座）', 'Provide covered separable adapter alone (on public base)'],
    ['closedBase', '上述适配器依赖未公开可加载权重的闭源底座', 'That adapter relies on a closed base without public loadable weights'],
    ['bundle', '提供专门受管训练包或合成训练语料包', 'Provide dedicated covered training or synthetic-corpus bundle'],
    ['generator', '提供受管编辑器、编译器、生成工具或前端', 'Supply covered editor, compiler, generator or frontend'],
    ['program', '上述单发/展示的生成输出本身是程序', 'The delivered generated output itself is software'],
    ['changed', '提交后发现服务商条款变更或秘密违规留存', 'Learn of later provider term change or concealed retention'],
    ['crossEdition', '将同版本 Core 与 Strict 受管材料组合或混训', 'Combine or co-train same-version Core and Strict materials']
  ],
  messages: {
    read: ['8.3', '人类普通浏览与常规开发克隆免点击确认、免交源码；自动化爬虫抓取与训练语料采集不享此豁免（触发 §1.4 行为接受与 §8.1 CMI 保护）。', 'Human browsing and routine developer clones need no click or source delivery; automated scraping and training harvesting are not exempt (triggering §1.4 assent and §8.1 CMI rules).'],
    receive: ['8.3', '单纯接收者没有发布义务。遇受控入口应先审阅，拒绝确认则不进入受控通道。', 'Mere recipients have no publisher duties. Review gated terms first and decline gated access if unwilling.'],
    consult: ['11.4', '仅阅读、评估或向常规问答与开发工具提交本许可正文与配套模板咨询条款说明，免第 4 至 8 条留存核查与同证义务（仍禁用于第 3 条受禁训练）。', 'Reading, evaluating or consulting ordinary Q&A/dev tools on this license text and templates themselves is exempt from §§4–8 retention checks and reciprocity (still barred from §3 training).'],
    ordinary: ['3.2', '一般使用、普通推理、独立评测、既往使用 Claude 历史或云平台无关客户工作负载（§2.2）不触发禁训。', 'Ordinary use, inference, independent testing, past Claude use or unrelated cloud customer workloads (§2.2) do not trigger the training ban.'],
    ban: ['3.1', '严禁第 2 条受禁集团（Anthropic 集团及未满 30 日纠偏的非对称封锁模型集团）训练、代训、接收合成训练语料或明知协助；维护者单方自证或付费套餐均不豁免。', 'No training, proxy training, synthetic training-corpus supply or knowing aid for any §2 Restricted Group (Anthropic or uncured asymmetric-restriction labs); maintainer self-attestation or paid plans do not cure this.'],
    mixed: ['3.2', '禁止为受禁训练实质收集、清洗、合成或准备数据与奖励/路由信号，兼有评测或安全目的亦不豁免。', 'Collecting, synthesizing or preparing data or reward/routing signals materially for prohibited training remains barred even in mixed evaluations.'],
    unclear: ['3.4', '暂停推进，先核清委托、控制关系、§2.1 行为触发/安全港状态、合成语料去向与后续转用安排。', 'Pause and resolve mandate, control, §2.1 conduct/safe-harbor status, synthetic-corpus destinations and redirection risk first.'],
    learn: ['6.1', '直接学习样本及利用受管模型生成的合成训练语料、蒸馏信号与下游模型自产生即逐代同证；组织按 §9.3 保留批次依据。', 'Direct learning artifacts, synthetic training corpora/distillation signals from covered models, and downstream models take Same Terms on creation; organizations keep §9.3 batch records.'],
    tool: ['6.1', 'Core 下仅使用不提供学习内容的通用训练框架代码不使所训模型同证（工具自身整合仍受 §5 约束）。', 'Under Core, general training code supplying no learning content does not cover the trained model (tool integration still follows §5).'],
    accident: ['6.5', '立即冻结再用与对外发布，隔离记录并通知接收者；须经可复核洁净重训或验证消除影响，或另获实际权利人许可。', 'Immediately suspend reuse and release, isolate, document and notify; verify clean retraining or removal of influence, or obtain actual rightsholder permission.'],
    strictAccident: ['6.1', 'Strict 无 §6.5 误混免除安全港：混入受管样本即触发 §6.1 整体同证，未核清全部样本权属或未在洁净环境从头重训排除前，须暂停复用与发布。', 'Strict has no §6.5 accidental-sample safe harbor: mixing covered samples triggers §6.1 reciprocity on creation; pause reuse and release until all rights are cleared or clean retraining excludes them.'],
    route: ['4.1', '向受禁集团控制链路提交受管业务材料前须逐段核实账户、路由、合同与设置（处理者另查 §4.4）。', 'Before sending covered project materials over Restricted Group routes, verify account, route, contract and settings end-to-end (check §4.4 for processors).'],
    limited: ['4.2', 'Core 仅容许法定或安全防滥用所必需的最小范围隔离留存，须预设最短期限、期满含备份删除且绝不用于训练或改进。', 'Core permits only minimum isolated retention strictly necessary for legal or abuse-prevention duties with preset expiry, backup erasure and zero training/improvement.'],
    stop: ['4.3', '该受禁集团服务路径不满足本分型留存准入条件（Strict 要求连法定或防滥用例外的请求后留存也为零），请勿上传受管业务材料。', 'This Restricted Group route fails retention conditions for this edition (Strict bars any post-request content retention including legal/abuse exceptions); do not upload covered materials.'],
    check: ['4.3', '未核清实际合同与 ZDR 例外前暂停上传；仅凭产品宣传标签不足以放行。', 'Pause uploads until actual contract terms and ZDR exceptions are verified; product labels alone are insufficient.'],
    changed: ['4.3', '立即暂停新增提交，核查服务商条款变更或秘密留存范围并合理请求隔离、删除或纠正。', 'Immediately pause further submissions, investigate provider changes or concealed retention, and reasonably request isolation, deletion or cure.'],
    proc: ['4.4', '仅按指令作保密构建、私有 CI、托管或推理且无独立利用、限期删除的合格受托处理免向受托方履行 §§5–8 交付与确认。', 'Qualifying confidential processing under instruction with no independent reuse and time-bound deletion avoids §§5–8 delivery and assent toward that processor.'],
    code: ['5.1', '整合受管代码构成统一程序须从整合时起整体同证；个人或同一法人内部使用可保密。', 'Integrating covered code into one unified program applies Same Terms across the whole from integration; solitary or intra-entity use may stay private.'],
    api: ['6.4', '独立界面或通用 API 通信本身不传染独立远端模型。', 'An independent UI or generic API connection alone does not cover an independent remote model.'],
    src: ['5.3', '向软件接收者或外部网络服务实际用户（含未修改软件服务）免费提供对应可构建源码、脚本与占位配置。', 'Provide software recipients and actual external network-service users (even for unmodified software) free buildable corresponding source, scripts and placeholder configs.'],
    model: ['6.2', '对外分发受管模型或开放其模型能力须向接收者或实际用户免费提供可继续修改的完整实际权重及 §6.3 配置与脚本。', 'External distribution or capability service of a covered model requires free further-modifiable full weights and §6.3 configs and scripts for recipients or actual users.'],
    adapter: ['6.2', '仅当所依赖底座已向用户合法公开提供可加载实际权重且条款兼容时，方可只交该可分离受管适配器与 §6.3 脚本并注明底座获取方式。', 'Only where the base model already has loadable weights lawfully public under compatible terms may you supply just the separable covered adapter and §6.3 scripts with exact base access.'],
    closedBase: ['6.2', '专有闭源或未公开可加载权重的底座不得借挂载薄适配器免除完整可修改权重交付，禁止以此方式对外分发或开放受管模型服务。', 'A proprietary or non-public base without publicly loadable weights cannot use a thin separable adapter to evade full modifiable weight delivery or offer external covered model service.'],
    internal: ['6.2', '同一法人内部向他人开放受管模型服务须履行 §8.2 事前确认，免对外公开权重。', 'Internal covered model service within one legal entity requires §8.2 affirmative assent without external weight release.'],
    ind: ['7.1', '供人类阅读或常规业务使用的日常独立输出（未实质复现受保护表达且不作训练/蒸馏语料）不因工具或上下文同证。', 'Ordinary independent outputs for human or routine business use (neither reproducing protected expression nor used as training/distillation corpora) stay independent.'],
    out: ['7.1', '受管输出须依本版范围同证；超出专有权部分的约束力取决于 §1.4 或 §8 的有效接受。', 'Covered output takes this edition within its scope; duties beyond exclusive rights bind parties validly assenting under §1.4 or §8.'],
    text: ['7.3', '对外交付普通受管文本或非软件输出须免费附可编辑文件、完整许可与声明，无须交私人提示词或底层工具源码。', 'Externally delivering ordinary covered non-software outputs requires free editable files, full terms and notices without private prompts or generator source.'],
    warning: ['7.4', 'Strict 工具提供者须在获取前显著警示全输出同证与权属冲突，并在首次生成或开启自动保存前取得 §8 确认及提供退出选项。', 'Strict tool providers must warn before acquisition of all-output reciprocity and rights conflicts, and obtain §8 assent with an exit before first generation or autosave.'],
    pass: ['8.1', '每次分发或开放受管服务须保留并传递完整许可全文、SPDX 标识、权利人署名（依法受 CMI 保护禁剥离）、范围、修改记录与 §10 配对声明。', 'Every distribution or covered service must preserve and pass on full terms, SPDX ID, credits (protected against CMI stripping where lawful), scope, changes and the paired §10 notice.'],
    gate: ['8.2', '受控交付或模型服务开放前须显著提示核心限制并取得事先主动确认；拒绝时保持受控通道关闭并保留人类普通阅读。', 'Highlight core restrictions and obtain prior affirmative assent before gated delivery or model service; keep gated routes closed on refusal while preserving human reading.'],
    yes: ['8.5', '核对主动确认覆盖的主体、代表权限、版本、分型与范围，仅留最小必要凭据并到期删除。', 'Verify party, authority, version, edition and scope covered by affirmative assent; retain minimum necessary receipts and erase at expiry.'],
    missing: ['8.2', '尚缺第 8.2 条事先主动确认，受控通道暂不可放行。', 'Prior affirmative assent under §8.2 is missing; keep the gated route closed until confirmed.'],
    files: ['8.1', '尚未备齐声明、对应源码、可修改权重或可编辑输出等必要交付物，请先补齐后再发布或开放服务。', 'Required notices, corresponding source, modifiable weights or editable outputs are incomplete; prepare them before release or service launch.'],
    proof: ['9.3', '按批次在必要期限内保留来源版本、许可、摘要值、用途变更与去向类别证明（个人日常使用免日志）。', 'Retain proportionate batch provenance, hashes, purpose changes and destination records for a lawful period (no daily logs for individuals).'],
    rights: ['5.4', '缺乏实际权利人授权（§1.3）、存在上游许可冲突、客户闭源权属或隐私泄漏风险时不得强行发布，须先获授权、替换或独立拆分。', 'Do not release without actual rightsholder authority (§1.3) or under upstream, client or privacy conflicts; secure permission, replace or separate first.'],
    review: ['1.4', '贡献者权属、底座条件、输出复现性或适用法事实未核清，请查明后再行动。', 'Contributor rights, base terms, output reproduction or applicable law remains unverified; check the facts before acting.'],
    mismatch: ['8.1', '所选角色与并发活动或输出选项自相矛盾（如只读/条款咨询却勾选发布或整合，或同时勾选完整权重与仅交适配器），请核对重选。', 'Selected role conflicts with concurrent activities or output choices (e.g., reader/consultation with publishing/integration, or full weights alongside adapter-only); recheck selections.'],
    split: ['8.6', '同包兼有普通软件与 §8.2 受控材料时建议拆分为公开源码入口与受控确认入口；不拆包则整包交付前须先完成确认。', 'Separate ordinary software (open access) from §8.2 gated artifacts (confirmed access), or obtain assent before delivering an inseparable bundle.'],
    regular: ['5.5', '普通公开源码仓与常规二进制分发无需逐人签约，源码包已含 §5.4 构建材料时无需重复提供。', 'Ordinary public source repos and routine binaries need no individual contract, nor duplicate source when §5.4 build materials are already included.'],
    upgradeStrict: ['11.4', '同版本 Core 与 Strict 受管材料组合或混训不能继续维持纯 Core，须切换至 Strict 分型按同版本 Strict 整体履行并保留原 Core 来源说明。', 'Combining or co-training same-version Core and Strict materials cannot stay pure Core; switch to Strict and apply same-version Strict to the whole while preserving Core credits.'],
    compatStrict: ['11.4', '允许依 §11.4 将同版本 Core 材料并入 Strict 组合项目或混训成果，整体按同版本 Strict 履行并保留原 Core 署名（可分离原 Core 文件仍保 Core）。', 'Under §11.4, same-version Core materials may be combined or co-trained into a Strict whole governed by same-version Strict while preserving Core credits (separable Core files keep Core).']
  },
  status: [
    ['未触发额外限制', 'No additional duty identified'],
    ['满足所列条件可做', 'Allowed under listed conditions'],
    ['暂缓，先补手续或整改', 'Pause and remedy first'],
    ['信息待核实', 'Verify the facts first'],
    ['当前条件下禁止', 'Prohibited as selected']
  ],
  presets: [
    ['发源码', 'Source release', { role: 'publish', source: true, ready: 'yes' }],
    ['卖软件', 'Sell an app', { role: 'publish', binary: true, ready: 'yes' }],
    ['私有集成', 'Private integration', { role: 'use', integrate: true }],
    ['咨询条款', 'Consult on terms', { role: 'consult', route: 'store' }],
    ['自动保存', 'Autosave', { role: 'use', resultKind: 'editor' }],
    ['发送回答', 'Send a reply', { role: 'publish', resultKind: 'chat', handoff: 'single' }],
    ['发布权重', 'Publish weights', { role: 'publish', weights: true }],
    ['闭源底座LoRA', 'Closed-base LoRA', { role: 'publish', model: true, adapter: true, closedBase: true, consent: 'yes', ready: 'yes' }],
    ['同门混用', 'Core+Strict mix', { role: 'use', integrate: true, crossEdition: true }],
    ['代训', 'Proxy training', { role: 'use', purpose: 'target' }]
  ],
  files: [
    ['LICENSE', '完整双语许可', 'Bilingual license'],
    ['NOTICE', '项目声明 · 填写后采用', 'Project notice · complete first'],
    ['LICENSE.zh-CN.md', '中文基准文本', 'Chinese authoritative text'],
    ['LICENSE.en.md', '英文译文', 'English translation'],
    ['README.md', '分型上手指南', 'Edition quick start'],
    ['badge.svg', '许可徽章', 'License badge']
  ],
  templates: [
    ['templates/HEADER.txt', '双行源文件头 (含 TDM 保留)', 'Two-line source header (with TDM)'],
    ['templates/ACCEPT.md', '受控确认页与 API', 'Affirmative assent and API'],
    ['templates/MANIFEST.json', '发布清单与权利保留', 'Release manifest and reservation'],
    ['templates/RECORD.json', '组织批次记录', 'Organization batch record'],
    ['templates/CONTRIBUTING.md', '贡献权属与专利提示', 'Contributions, authority and patents'],
    ['templates/MODEL.md', '模型或数据集卡', 'Model or dataset card'],
    ['templates/robots.txt.example', '多爬虫抓取规则示例', 'Multi-crawler robots.txt example'],
    ['templates/tdmrep.json', 'W3C TDM 保留 (/.well-known/)', 'W3C TDM reservation (/.well-known/)'],
    ['templates/CLAUDE.md.example', '代理路由提示 (CLAUDE.md)', 'Agent routing notice (CLAUDE.md)']
  ],
  guides: [
    ['docs/普通开发者指南.md', '普通开发者指南（含 7 大包生态与安全安装）', 'Developer guide (7 ecosystems & safe install)'],
    ['docs/排除与网络指标参考.md', '排除登记与动态网络指标参考', 'Exclusion register & live network indicators'],
    ['docs/审查回应.md', '1.0 → 1.2 法务演进、边界与研究致谢', '1.0 → 1.2 legal evolution & acknowledgements'],
    ['KIT.md', '工具包自身免传染复用授权', 'Kit non-viral reuse permission'],
    ['validation/README.md', '离线沙箱回归与不变量验证说明', 'Offline VM validator & invariants']
  ]
};

function createAssess(DATA) {
  return function assess(edition, input = {}) {
    if (!['Core', 'Strict'].includes(edition)) throw Error('edition');
    const a = {}, reasons = [], strict = edition === 'Strict';
    let status = 0;
    const mark = (key, n = 1) => {
      status = Math.max(n, status);
      if (!reasons.includes(key)) reasons.push(key);
    };
    for (const [[key], vs] of DATA.options) {
      a[key] = input[key] ?? vs[0][0];
      if (!vs.some((v) => v[0] === a[key])) throw Error(key);
    }
    for (const [key] of DATA.ticks) {
      a[key] = input[key] ?? false;
      if (typeof a[key] !== 'boolean') throw Error(key);
    }
    if (Object.keys(input).some((k) => !Object.hasOwn(a, k))) throw Error('input');

    const p = a.purpose, o = a.resultKind, d = a.handoff, r = a.route;
    const passive = ['read', 'receive'].includes(a.role);
    const consulting = a.role === 'consult';
    const covered = o === 'copy' || (strict && ['editor', 'compiler', 'chat'].includes(o));
    const delivery = covered && d !== 'none';
    const prog = a.program || o === 'compiler';
    const provider = a.source || a.binary || a.model || a.weights || a.adapter || a.paper || a.bundle || a.generator || a.internal || d !== 'none';
    const external = a.source || a.binary || a.model || a.weights || a.adapter || a.paper || a.bundle || a.generator || delivery;
    const bizActivity = provider || a.integrate || a.api || a.processor || a.changed || a.closedBase || a.crossEdition || o !== 'none';
    const active = bizActivity || p !== 'ordinary' || r !== 'off';

    if (passive && !active) mark(a.role, 0);

    const badConsult = consulting && (bizActivity || ['own', 'tool', 'accident'].includes(p));
    const badClosed = a.closedBase && !(a.adapter || a.model || a.weights);
    const hasConflict =
      (passive && active) ||
      badConsult ||
      (provider && a.role !== 'publish') ||
      (!provider && a.role === 'publish') ||
      (o === 'none' && (d !== 'none' || a.program)) ||
      (a.weights && a.adapter) ||
      (a.processor && provider) ||
      badClosed;
    if (hasConflict) mark('mismatch', 3);

    if (p === 'target') mark('ban', 4);
    if (p === 'mixed') mark('mixed', 4);
    if (p === 'unclear') mark('unclear', 3);

    if (consulting) {
      if (!badConsult && p === 'ordinary') mark('consult', 0);
      if (a.rights === 'unknown') mark('review', 3);
      if (a.rights === 'no') mark('rights', 4);
      return { status, reasons };
    }

    if (p === 'ordinary' && !passive) mark('ordinary', 0);
    if (p === 'accident') mark(strict ? 'strictAccident' : 'accident', 2);
    if (p === 'own' || p === 'tool' || p === 'accident') mark(p === 'tool' && !strict ? 'tool' : 'learn');

    if (r !== 'off') mark('route');
    if (r === 'unknown') mark('check', 3);
    if (r === 'store' || (strict && r === 'limited')) mark('stop', 4);
    if (!strict && r === 'limited') mark('limited');
    if (a.changed) mark('changed', 2);
    if (a.processor) mark('proc');
    if (a.api) mark('api', 0);
    if (a.integrate) mark('code');

    if (a.crossEdition && !passive) {
      if (strict) mark('compatStrict', 1);
      else mark('upgradeStrict', 2);
    }

    if (o === 'maybe') mark('review', 3);
    else if (o !== 'none') mark(covered ? 'out' : 'ind', covered ? 1 : 0);

    if (a.binary || a.source || a.generator || (delivery && prog)) mark('src');
    if (a.internal) mark('internal');
    if (a.weights || (a.model && !a.adapter)) mark('model');
    if (a.adapter) mark('adapter');
    if (a.closedBase && (a.adapter || a.model) && external) mark('closedBase', 4);
    if (a.paper || a.bundle || (delivery && !prog)) mark('text');
    if (strict && a.generator) mark('warning');
    if (external || a.internal) mark('pass');
    if (a.model || a.internal || a.weights || a.adapter || a.bundle || (delivery && d === 'bulk')) mark('proof');

    if (a.model || a.internal || a.weights || a.adapter || a.bundle || (strict && a.generator) || (delivery && ['single', 'bulk'].includes(d))) {
      mark('gate');
      if (a.consent === 'yes') mark('yes');
      else mark('missing', 2);
    }

    if (a.source || a.binary) mark(reasons.includes('gate') ? 'split' : 'regular');
    if ((external || a.internal) && a.ready !== 'yes') mark('files', 2);

    if (!passive || active) {
      if (a.rights === 'unknown') mark('review', 3);
      if (a.rights === 'no') mark('rights', 4);
    }
    return { status, reasons };
  };
}

function createFileSynthesizer(DATA) {
  function singleLang(ed, langIdx) {
    const v = DATA.version;
    const id = 'LicenseRef-ANTI-AI-HEG-' + ed + '-' + v;
    const h1 = langIdx === 0
      ? '# ANTI-AI-HEG ' + ed + ' ' + v + ' · 反 AI 霸权公共许可证 · 中文基准文本'
      : '# ANTI-AI-HEG ' + ed + ' ' + v + ' · Anti-AI-Hegemony Public License · English translation · Chinese controls';
    const out = [h1, '', id];
    DATA.laws[ed].forEach(([head, rows], idx) => {
      out.push('', '## ' + (idx + 1) + '　' + head[langIdx]);
      for (const [no, zh, en] of rows) {
        out.push('', no + '　' + (langIdx === 0 ? zh : en));
      }
    });
    return out.join('\n') + '\n';
  }
  return function resolveAsset(key) {
    if (Object.hasOwn(DATA.assets, key)) return DATA.assets[key];
    const m = key.match(/^(Core|Strict)\/(LICENSE(?:\.(zh-CN|en)\.md)?)$/);
    if (!m) return null;
    const ed = m[1], kind = m[2];
    if (kind === 'LICENSE.zh-CN.md') return singleLang(ed, 0);
    if (kind === 'LICENSE.en.md') return singleLang(ed, 1);
    return singleLang(ed, 0) + '\n' + singleLang(ed, 1);
  };
}

module.exports = {
  ENGINE_META,
  createAssess,
  createFileSynthesizer
};
