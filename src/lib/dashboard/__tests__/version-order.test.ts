import { isMoreRecentVersion, versionCompare } from '@/src/lib/core-ui-utilities'

describe('version order', () => {
  const ordered = [
    '3.3.1', '3.4.9', '3.4.10', '3.10.0-rc1', '3.10.0', '3.10.2', '3.11', '3.11.1',
    'performer-batching', 'tmp-rfc0087-perf', '3.11.x', 'main',
  ]

  test('branch names do not disturb the order of releases', () => {
    for (let i = 0; i < ordered.length; i++) {
      const rotated = [...ordered.slice(i), ...ordered.slice(0, i)]
      expect(rotated.sort(versionCompare)).toEqual(ordered)
      expect(rotated.reverse().sort(versionCompare)).toEqual(ordered)
    }
  })

  test('legacy snapshot versions keep their place before the release', () => {
    expect(['1.0.3', '1.0.3-20241025.022106+960bdda', '1.0.2'].sort(versionCompare))
      .toEqual(['1.0.2', '1.0.3-20241025.022106+960bdda', '1.0.3'])
  })

  test('the branch 3.11 is more recent than 3.3.1 and 3.10.2', () => {
    expect(isMoreRecentVersion('3.11', '3.3.1')).toBe(true)
    expect(isMoreRecentVersion('3.11', '3.10.2')).toBe(true)
    expect(isMoreRecentVersion('3.3.1', '3.11')).toBe(false)
  })
})
