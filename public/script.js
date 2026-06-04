const waitlistForms = document.querySelectorAll('[data-waitlist-form]');

function setFormStatus(form, message, type) {
  const status = form.querySelector('.form-status');
  if (!status) return;
  status.textContent = message;
  status.className = `form-status ${type || ''}`.trim();
}

waitlistForms.forEach(form => {
  form.addEventListener('submit', async event => {
    event.preventDefault();

    const button = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);
    const payload = {
      email: formData.get('email'),
      reason: formData.get('reason') || '',
      source: 'Memori landing page',
    };

    button.disabled = true;
    button.textContent = 'Saving...';
    setFormStatus(form, '', '');

    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(result.message || 'Please try again.');
      }

      form.reset();
      setFormStatus(form, result.message, 'success');
    } catch (error) {
      setFormStatus(form, error.message || 'Something went wrong. Please try again.', 'error');
    } finally {
      button.disabled = false;
      button.textContent = form.classList.contains('expanded-form')
        ? 'Join the Memori Waitlist'
        : 'Join the Waitlist';
    }
  });
});
