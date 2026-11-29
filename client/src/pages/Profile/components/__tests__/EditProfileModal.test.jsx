import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { renderWithProviders } from '../../../../utils/test-utils';
import EditProfileModal from '../EditProfileModal';

// authApi's interceptor already unwraps axios responses, so the API resolves
// with the server's ApiResponse body: { statusCode, data, message, success }.
const patch = vi.fn();
vi.mock('@/features/auth/authApi', () => ({
  default: { patch: (...args) => patch(...args), post: vi.fn() },
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({
  toast: { success: (...a) => toastSuccess(...a), error: (...a) => toastError(...a) },
}));

const initialData = { displayName: 'Old Name', username: 'old_user' };

describe('EditProfileModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows success and updates the store when the save succeeds', async () => {
    const savedUser = { name: 'New Name', username: 'old_user', email: 'a@test.dev' };
    patch.mockResolvedValue({ statusCode: 200, success: true, data: { user: savedUser }, message: 'Success' });
    const onClose = vi.fn();

    const { store } = renderWithProviders(
      <EditProfileModal isOpen onClose={onClose} initialData={initialData} />,
    );

    fireEvent.change(screen.getByDisplayValue('Old Name'), { target: { value: 'New Name' } });
    fireEvent.click(screen.getByText('Save Changes'));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith('/user/profile', { name: 'New Name', username: 'old_user' });
    expect(toastSuccess).toHaveBeenCalledWith('Profile updated successfully');
    expect(toastError).not.toHaveBeenCalled();
    expect(store.getState().auth.user).toEqual(savedUser);
  });

  it('shows the server message when the save fails', async () => {
    patch.mockRejectedValue({ response: { status: 400, data: { message: 'username already exists' } } });
    const onClose = vi.fn();

    renderWithProviders(<EditProfileModal isOpen onClose={onClose} initialData={initialData} />);
    fireEvent.click(screen.getByText('Save Changes'));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('username already exists'));
    expect(onClose).not.toHaveBeenCalled();
  });
});
