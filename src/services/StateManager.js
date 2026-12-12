/*!
 * SPDX-FileCopyrightText: 2025 Olav and Niklas Seyfarth, Contributors <https://github.com/datenschutz-individuell/twofactor_email/blob/main/CONTRIBUTORS.md>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import Axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'
import Logger from '../Logger.js'

/**
 * A well-formed backend result is always a plain object. Anything else on a
 * 2xx response (null, an empty 204 body, an array, a primitive) breaks the
 * contract and must not be handed to the store, which dereferences it.
 *
 * This only guards the shape: an object with unexpected keys still passes
 * through, as validating the values would duplicate the backend
 * SettingsValidator for a trusted first-party endpoint.
 *
 * @param {unknown} data The response body to check
 * @return {boolean} Whether the body is a usable result object
 */
function isResultObject(data) {
	return !!data && typeof data === 'object' && !Array.isArray(data)
}

/**
 * @typedef {{
 *   enabled: boolean,
 *   error: string|boolean
 * }} PersistStateResult
 */

/**
 * Makes the backend save the twofactor "email" enabled/disabled state.
 *
 * @param {boolean} enabled Enable or disable?
 * @return {Promise<PersistStateResult>}
 */
export function persistState(enabled) {
	const url = generateUrl('/apps/twofactor_email/state/save')
	const data = {
		state: enabled,
	}

	Logger.debug('sending two-factor email state change request', data)
	return Axios.post(url, data)
		.then((resp) => {
			// here HTTP 2xx only, HTTP 4xx error codes go to catch
			if (!isResultObject(resp.data)) {
				return { enabled: false, error: 'save-failed' }
			}
			return resp.data
		}).catch((error) => {
			Logger.error('failed to save two-factor email state', error)

			if (error.response && error.response.data && error.response.data.error) {
				return {
					enabled: false,
					error: error.response.data.error,
				}
			}

			// fallback for network or other unexpected errors
			return {
				enabled: false,
				error: 'save-failed',
			}
		})
}

/**
 * On success the saved settings are returned; on a validation error `errors`
 * maps each offending field to its error code; on an unexpected failure
 * `error` is set.
 *
 * @typedef {{
 *   codeLength?: number,
 *   codeValidMinutes?: number,
 *   eMailTemplate?: string,
 *   errors?: Object<string, string>,
 *   error?: string
 * }} PersistAdminSettingsResult
 */

/**
 * Makes the backend save the admin settings.
 *
 * @param {object} settings The admin settings to save
 * @return {Promise<PersistAdminSettingsResult>}
 */
export function persistAdminSettings(settings) {
	const url = generateUrl('/apps/twofactor_email/admin/save')

	Logger.debug('sending two-factor email admin settings', settings)
	return Axios.post(url, settings)
		.then((resp) => {
			if (resp.status !== 200 || !isResultObject(resp.data)) {
				return { error: 'save-failed' }
			}
			return resp.data
		}).catch((error) => {
			// A 400 carries a field->code map of the failed validation checks so
			// the UI can flag the offending fields; anything else is unexpected.
			const errors = error.response?.data?.errors
			if (errors && typeof errors === 'object' && !Array.isArray(errors)) {
				return { errors }
			}
			Logger.error('failed to save two-factor email admin settings', error)
			return { error: 'save-failed' }
		})
}

/**
 * Resets the admin settings to their default values.
 *
 * @return {Promise<PersistAdminSettingsResult>}
 */
export function resetAdminSettings() {
	const url = generateUrl('/apps/twofactor_email/admin/reset')

	Logger.debug('resetting two-factor email admin settings to defaults')
	return Axios.post(url)
		.then((resp) => {
			if (resp.status !== 200 || !isResultObject(resp.data)) {
				return { error: 'reset-failed' }
			}
			return resp.data
		}).catch(() => {
			return { error: 'reset-failed' }
		})
}
