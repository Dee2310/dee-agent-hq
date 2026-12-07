import { Office3DScene } from '/static/office3d.js';

const { createApp, ref, computed, onMounted, onUnmounted, nextTick } = Vue;

createApp({
  setup() {
    const canvasContainer = ref(null);
    const activeView = ref('overview');
    const rooms = ref({});
    const agents = ref({});
    const brain = ref({ notes_count: 0, recent_memories: [], revenue_goal_usd: 10000 });
    const tasks = ref([]);
    const teamMessages = ref([]);
    const proposals = ref([]);
    const revenueEntries = ref([]);
    const portfolioApps = ref([]);

    const selectedRoomId = ref(null);
    const commandTarget = ref('paystack');
    const commandInput = ref('');
    const teamPostInput = ref('');
    const roomTags = ref([]);
    const agentPills = ref([]);
    const lightingMode = ref('auto');
    const hqPin = ref(localStorage.getItem('agent_hq_pin') || '');
    const isDispatching = ref(false);
    const isPulsing = ref(false);
    const watClock = ref('');
    const toast = ref({ visible: false, text: '', type: 'info', icon: '⚡' });

    const editingAgentModal = ref(false);
    const showStudioModal = ref(false);
    const showRevenueModal = ref(false);
    const showPortfolioModal = ref(false);

    const agentForm = ref({
      id: '',
      name: '',
      room: 'paystack',
      role: '',
      mission: '',
      task: '',
      toolsStr: 'Neon PostgreSQL, Gemini API',
      rule: "Never execute external sends, deploys, or financial mutations without Dee's approval."
    });

    const studioForm = ref({
      name: '',
      business: '',
      color: '#06b6d4'
    });

    const revenueForm = ref({
      client_or_source: '',
      stream: 'Stream A: Paystack & WhatsApp B2B Automation',
      amount_usd: 350,
      status: 'paid',
      notes: ''
    });

    const portfolioForm = ref({
      name: '',
      problem_solved: '',
      stack: 'Node.js, Express, PostgreSQL, Paystack, Render',
      live_url: '',
      repo_url: '',
      status: 'live'
    });

    let office3d = null;
    let animationFrameId = null;
    let clockInterval = null;
    let ws = null;
    let isDragging = false;
    let prevX = 0;
    let initialPinchDist = null;
    let toastTimer = null;

    const updateWatClock = () => {
      try {
        watClock.value = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Africa/Lagos',
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        }).format(new Date());
      } catch {
        watClock.value = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      if (office3d && lightingMode.value === 'auto') {
        office3d.syncRealTimeEnvironment();
      }
    };

    const showToast = (text, type = 'success', icon = '⚡') => {
      toast.value = { visible: true, text, type, icon };
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toast.value.visible = false;
      }, 3800);
    };

    const promptForPin = () => {
      const entered = window.prompt('Enter your Agent HQ 4-digit PIN:', hqPin.value);
      if (entered !== null && entered.trim()) {
        hqPin.value = entered.trim();
        localStorage.setItem('agent_hq_pin', hqPin.value);
        showToast('HQ PIN saved on this device', 'success', '🔒');
        return true;
      }
      return false;
    };

    const apiPost = async (url, bodyObj = {}, method = 'POST') => {
      let resp = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-HQ-PIN': hqPin.value
        },
        body: method === 'DELETE' ? undefined : JSON.stringify(bodyObj)
      });
      if (resp.status === 403 && promptForPin()) {
        resp = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'X-HQ-PIN': hqPin.value
          },
          body: method === 'DELETE' ? undefined : JSON.stringify(bodyObj)
        });
      }
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        showToast(data.error || 'Request failed', 'error', '⚠️');
        return null;
      }
      return data;
    };

    const totalAgentCount = computed(() => Object.keys(agents.value).length);
    const runningAgentCount = computed(() =>
      Object.values(agents.value).filter((a) => a.state === 'working').length
    );
    const runningTasks = computed(() => tasks.value.filter((t) => t.status === 'running'));
    const waitingTasks = computed(() => tasks.value.filter((t) => t.status === 'waiting'));
    const pendingProposals = computed(() => proposals.value.filter((p) => p.status === 'pending'));

    const totalPaidRevenue = computed(() =>
      revenueEntries.value
        .filter((r) => r.status === 'paid')
        .reduce((sum, r) => sum + Number(r.amount_usd || 0), 0)
    );
    const totalPipelineRevenue = computed(() =>
      revenueEntries.value
        .filter((r) => r.status !== 'paid')
        .reduce((sum, r) => sum + Number(r.amount_usd || 0), 0)
    );
    const streamARevenue = computed(() =>
      revenueEntries.value
        .filter((r) => (r.stream || '').includes('Stream A'))
        .reduce((sum, r) => sum + Number(r.amount_usd || 0), 0)
    );
    const streamBRevenue = computed(() =>
      revenueEntries.value
        .filter((r) => !(r.stream || '').includes('Stream A'))
        .reduce((sum, r) => sum + Number(r.amount_usd || 0), 0)
    );
    const goalPercent = computed(() =>
      Math.min(100, Math.round((totalPaidRevenue.value / 10000) * 100))
    );

    const lightingLabel = computed(() => lightingMode.value.toUpperCase());
    const cycleLighting = () => {
      const order = ['auto', 'day', 'dusk', 'night'];
      lightingMode.value = order[(order.indexOf(lightingMode.value) + 1) % order.length];
      if (office3d) office3d.setLightingMood(lightingMode.value);
    };

    const formatUnixTime = (ts) => {
      if (!ts) return 'Just now';
      try {
        return new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Africa/Lagos',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        }).format(new Date(ts * 1000));
      } catch {
        return 'Now';
      }
    };

    const openAgentEditor = (ag) => {
      if (ag) {
        agentForm.value = {
          id: ag.id,
          name: ag.name,
          room: ag.room || 'paystack',
          role: ag.role || '',
          mission: ag.mission || '',
          task: ag.task || '',
          toolsStr: (ag.tools || []).join(', '),
          rule: ag.rule || "Never execute external sends, deploys, or financial mutations without Dee's approval."
        };
      } else {
        agentForm.value = {
          id: '',
          name: '',
          room: 'athletics',
          role: 'Indoor Volleyball Setter & Conditioning Specialist',
          mission: 'Manage setter conditioning, vertical jump progression, and isometric shin/patellar knee tendon recovery protocols.',
          task: 'Build weekly setter conditioning, isometric knee/shin pre-hab, and post-training recovery protocol',
          toolsStr: 'Neon PostgreSQL, Gemini API, Training Load Log',
          rule: 'Never prescribe high-impact plyometrics when shin or knee soreness is flagged; prioritize tendon recovery.'
        };
      }
      editingAgentModal.value = true;
    };

    const saveAgentForm = async () => {
      if (!agentForm.value.name.trim()) {
        showToast('Enter an agent name first', 'error', '⚠️');
        return;
      }
      const res = await apiPost('/api/agents', {
        id: agentForm.value.id || undefined,
        name: agentForm.value.name,
        room: agentForm.value.room,
        role: agentForm.value.role,
        mission: agentForm.value.mission,
        task: agentForm.value.task,
        tools: agentForm.value.toolsStr,
        rule: agentForm.value.rule,
        state: 'working'
      });
      if (res) {
        editingAgentModal.value = false;
        showToast(`Agent "${res.agent.name}" active!`, 'success', '🧠');
      }
    };

    const submitStudio = async () => {
      if (!studioForm.value.name.trim()) {
        showToast('Enter a studio name first', 'error', '⚠️');
        return;
      }
      const res = await apiPost('/api/studios', studioForm.value);
      if (res) {
        showStudioModal.value = false;
        studioForm.value.name = '';
        studioForm.value.business = '';
        showToast(`Created studio "${res.studio.name}"!`, 'success', '🏛️');
      }
    };

    const removeAgent = async (agentId) => {
      const res = await apiPost(`/api/agents/${agentId}`, {}, 'DELETE');
      if (res) {
        editingAgentModal.value = false;
        if (office3d) office3d.removeAgentMesh(agentId);
        showToast('Agent removed', 'info', '🗑️');
      }
    };

    const handleProposal = async (proposalId, approve) => {
      const res = await apiPost('/api/proposals/resolve', { proposal_id: proposalId, approve });
      if (res) {
        showToast(approve ? 'Approved & spawned specialist!' : 'Proposal dismissed', 'success', '✅');
      }
    };

    const triggerPulseNow = async () => {
      isPulsing.value = true;
      try {
        const res = await apiPost('/api/cron/pulse', {});
        if (res) {
          showToast(
            res.alerts?.length
              ? `Pulse complete: ${res.alerts.length} deliverables generated`
              : 'All agents checked & working!',
            'success',
            '⚡'
          );
        }
      } finally {
        isPulsing.value = false;
      }
    };

    const postDirective = async () => {
      if (!teamPostInput.value.trim()) return;
      const res = await apiPost('/api/team/message', { text: teamPostInput.value });
      if (res) {
        teamPostInput.value = '';
        showToast('Posted to Team Channel', 'success', '📢');
      }
    };

    const submitRevenue = async () => {
      const res = await apiPost('/api/revenue', revenueForm.value);
      if (res) {
        showRevenueModal.value = false;
        revenueForm.value.client_or_source = '';
        showToast(`Logged +$${res.entry.amount_usd} toward $10k!`, 'success', '💰');
      }
    };

    const submitPortfolioApp = async () => {
      const res = await apiPost('/api/portfolio', portfolioForm.value);
      if (res) {
        showPortfolioModal.value = false;
        portfolioForm.value.name = '';
        portfolioForm.value.problem_solved = '';
        showToast(`Added "${res.app.name}" to Portfolio`, 'success', '🚀');
      }
    };

    const sendCommand = async () => {
      const text = commandInput.value.trim();
      if (!text) return;
      isDispatching.value = true;
      try {
        const res = await apiPost('/api/command', { prompt: text, room: commandTarget.value });
        if (res) {
          commandInput.value = '';
          showToast(res.message || 'Dispatched!', 'success', '🚀');
        }
      } finally {
        isDispatching.value = false;
      }
    };

    const approveTask = async (taskId) => {
      const res = await apiPost('/api/tasks/approve', { task_id: taskId });
      if (res) {
        showToast(res.detail || 'Approved!', 'success', '✅');
      }
    };

    const clampRadius = (r) => Math.max(10, Math.min(46, r));
    const onWheel = (e) => {
      if (office3d) office3d.targetCameraRadius = clampRadius(office3d.targetCameraRadius + e.deltaY * 0.02);
    };
    const onPointerDown = (e) => { isDragging = true; prevX = e.clientX; };
    const onPointerMove = (e) => {
      if (!isDragging || !office3d) return;
      const delta = -(e.clientX - prevX) * 0.007;
      office3d.targetCameraAngle += delta;
      office3d.angularVelocity = delta * 18;
      prevX = e.clientX;
    };
    const onPointerUp = () => { isDragging = false; };

    const getTouchDist = (t1, t2) => Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
    const onTouchStart = (e) => {
      if (e.touches.length === 1) {
        isDragging = true;
        prevX = e.touches[0].clientX;
        initialPinchDist = null;
      } else if (e.touches.length === 2) {
        isDragging = false;
        initialPinchDist = getTouchDist(e.touches[0], e.touches[1]);
      }
    };
    const onTouchMove = (e) => {
      if (!office3d) return;
      if (e.touches.length === 1 && isDragging) {
        const delta = -(e.touches[0].clientX - prevX) * 0.009;
        office3d.targetCameraAngle += delta;
        office3d.angularVelocity = delta * 18;
        prevX = e.touches[0].clientX;
      } else if (e.touches.length === 2 && initialPinchDist) {
        const d = getTouchDist(e.touches[0], e.touches[1]);
        office3d.targetCameraRadius = clampRadius(office3d.targetCameraRadius + (initialPinchDist - d) * 0.07);
        initialPinchDist = d;
      }
    };
    const onTouchEnd = () => { isDragging = false; initialPinchDist = null; };

    const selectRoom = (roomId) => {
      selectedRoomId.value = roomId;
      commandTarget.value = roomId;
      if (office3d) office3d.targetCameraRadius = 15.5;
    };

    const clearFocus = () => {
      selectedRoomId.value = null;
      if (office3d) office3d.targetCameraRadius = 30;
    };

    const switchToNeural = async () => {
      activeView.value = 'neural';
      await nextTick();
      if (office3d) office3d.resize();
    };

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      if (activeView.value !== 'neural' || !office3d) return;
      const selRoom = selectedRoomId.value ? rooms.value[selectedRoomId.value] : null;
      office3d.renderFrame(performance.now(), selRoom, rooms.value, agents.value);
      const projected = office3d.projectLabels(rooms.value, agents.value);
      roomTags.value = projected.roomTags;
      agentPills.value = projected.agentPills;
    };

    const syncSceneEntities = () => {
      if (!office3d) return;
      Object.values(rooms.value).forEach((rm) => office3d.createRoom(rm));
      Object.values(agents.value).forEach((ag) => office3d.ensureAgent(ag, rooms.value));
      for (const existingId of Object.keys(office3d.agentMeshes)) {
        if (!agents.value[existingId]) office3d.removeAgentMesh(existingId);
      }
    };

    const connectWebSocket = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);

      ws.onmessage = (event) => {
        let data;
        try { data = JSON.parse(event.data); } catch { return; }

        if (data.rooms) rooms.value = data.rooms;
        if (data.agents) agents.value = data.agents;
        if (data.brain) brain.value = data.brain;
        if (data.tasks) tasks.value = data.tasks;
        if (data.team_messages) teamMessages.value = data.team_messages;
        if (data.proposals) proposals.value = data.proposals;
        if (data.revenue_entries) revenueEntries.value = data.revenue_entries;
        if (data.portfolio_apps) portfolioApps.value = data.portfolio_apps;

        if (data.type === 'AGENT_UPDATE' && data.agent) {
          agents.value[data.agent.id] = { ...data.agent };
        }
        syncSceneEntities();
      };

      ws.onclose = () => setTimeout(connectWebSocket, 3000);
    };

    const handleResize = () => { if (office3d) office3d.resize(); };

    onMounted(() => {
      office3d = new Office3DScene(canvasContainer.value);
      updateWatClock();
      clockInterval = setInterval(updateWatClock, 30000);
      animate();
      connectWebSocket();
      window.addEventListener('resize', handleResize);
    });

    onUnmounted(() => {
      cancelAnimationFrame(animationFrameId);
      clearInterval(clockInterval);
      window.removeEventListener('resize', handleResize);
      if (ws) ws.close();
    });

    return {
      canvasContainer, activeView, rooms, agents, brain, tasks,
      teamMessages, proposals, revenueEntries, portfolioApps,
      selectedRoomId, commandTarget, commandInput, teamPostInput,
      roomTags, agentPills, lightingLabel, hqPin, isDispatching, isPulsing,
      watClock, toast, editingAgentModal, showStudioModal, showRevenueModal, showPortfolioModal,
      agentForm, studioForm, revenueForm, portfolioForm,
      totalAgentCount, runningAgentCount, runningTasks, waitingTasks,
      pendingProposals, totalPaidRevenue, totalPipelineRevenue,
      streamARevenue, streamBRevenue, goalPercent,
      promptForPin, cycleLighting, formatUnixTime,
      openAgentEditor, saveAgentForm, submitStudio, removeAgent, handleProposal,
      triggerPulseNow, postDirective, submitRevenue, submitPortfolioApp,
      sendCommand, approveTask, selectRoom, clearFocus, switchToNeural,
      onPointerDown, onPointerMove, onPointerUp, onWheel,
      onTouchStart, onTouchMove, onTouchEnd
    };
  }
}).mount('#app');