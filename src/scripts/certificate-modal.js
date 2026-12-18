const trigger = document.querySelector('.senati-certificate');
const modal = document.getElementById('certificateModal');

if (trigger && modal) {
  trigger.addEventListener('click', () => {
    modal.showModal();
    document.body.style.overflow = 'hidden';
  });
  trigger.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      trigger.click();
    }
  });
  modal.addEventListener('click', event => {
    if (event.target === modal || event.target.closest('.close-btn')) modal.close();
  });
  modal.addEventListener('close', () => {
    document.body.style.overflow = '';
  });
}
