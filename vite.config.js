/*
 * SPDX-FileCopyrightText: 2025 Olav and Niklas Seyfarth, Contributors <https://github.com/datenschutz-individuell/twofactor_email/blob/main/CONTRIBUTORS.md>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { createAppConfig } from '@nextcloud/vite-config'

// noinspection JSUnusedGlobalSymbols
export default createAppConfig({
	personal_settings: 'src/PersonalSettings.js',
	admin_settings: 'src/AdminSettings.js',
	login_setup: 'src/LoginSetup.js',
	login_challenge: 'src/LoginChallenge.js',
}, {
	extractLicenseInformation: {
		validateLicenses: true,
	},
	// The default of @nextcloud/vite-config puts everything that two entry points
	// share into one chunk. The login challenge, the page every user loads on every
	// login, then also loads Vue, which it does not use: 95 kB gzipped instead of
	// 44 kB. Splitting per set of entry points avoids that. Do not copy more from
	// the default: `entriesAwareMergeThreshold`, or `minSize` together with the
	// `remain` group, brings Vue back in.
	codeSplitting: {
		groups: [{ name: 'common', entriesAware: true }],
	},
})
