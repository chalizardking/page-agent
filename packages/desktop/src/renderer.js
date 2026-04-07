const taskInput = document.getElementById('task-input');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const statusBox = document.getElementById('status-box');

function appendLog(message) {
  const div = document.createElement('div');
  div.className = 'log-entry';

  const time = new Date().toLocaleTimeString();
  div.textContent = `[${time}] ${message}`;

  statusBox.appendChild(div);
  statusBox.scrollTop = statusBox.scrollHeight;
}

startBtn.addEventListener('click', async () => {
  const task = taskInput.value.trim();
  if (!task) {
    alert('Please enter a task.');
    return;
  }

  startBtn.disabled = true;
  stopBtn.disabled = false;
  taskInput.disabled = true;

  statusBox.innerHTML = '';
  appendLog(`Starting task: ${task}`);

  try {
    await window.electronAPI.startTask(task, {});
  } catch (err) {
    appendLog(`Error: ${err.message}`);
    startBtn.disabled = false;
    stopBtn.disabled = true;
    taskInput.disabled = false;
  }
});

stopBtn.addEventListener('click', async () => {
  appendLog('Stopping task...');
  await window.electronAPI.stopTask();
});

window.electronAPI.onTaskStatusUpdate((status) => {
  if (status.message) {
    appendLog(status.message);
  }

  if (status.status === 'completed' || status.status === 'error') {
    startBtn.disabled = false;
    stopBtn.disabled = true;
    taskInput.disabled = false;
  }
});
