import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/synthetic_data.dart';
import 'package:mobile/main.dart';
import 'package:mobile/models/models.dart';


/// Members lives under More on Android, matching phone web (PROD-005 revision 5).
/// A tall test screen so every grouped task row is built without scrolling.
void useTallScreen(WidgetTester tester) {
  tester.view.physicalSize = const Size(800, 3000);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

Future<void> openMembers(WidgetTester tester) async {
  await tester.tap(find.byIcon(Icons.more_horiz));
  await tester.pumpAndSettle();
  await tester.tap(find.byKey(const Key('more-members')));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('Navigation across the five bottom destinations', (
    WidgetTester tester,
  ) async {
    useTallScreen(tester);
    final repo = SyntheticDataRepository();
    await tester.pumpWidget(TeamManagerApp(initialRepo: repo));
    await tester.pumpAndSettle();

    // 1. For you: the owner owes one review and sees it with its key.
    expect(find.byKey(const Key('for-you-headline')), findsOneWidget);
    expect(find.text('One review is waiting on you.'), findsOneWidget);
    expect(find.byKey(const Key('for-you-tsk-101')), findsOneWidget);
    expect(find.text('AQ-42'), findsOneWidget);

    // 2. My tasks lists only the signed-in person's work.
    await tester.tap(find.byIcon(Icons.task_alt_outlined));
    await tester.pumpAndSettle();
    expect(find.text('No tasks match active criteria.'), findsOneWidget);

    // 3. Members opens from More.
    await openMembers(tester);
    expect(find.text('All roles'), findsOneWidget);
    for (
      var attempt = 0;
      attempt < 8 && find.text('Alex Rivera').evaluate().isEmpty;
      attempt++
    ) {
      await tester.drag(find.byType(ListView).first, const Offset(0, -160));
      await tester.pumpAndSettle();
    }
    expect(find.text('Alex Rivera'), findsAtLeastNWidgets(1));
    await tester.pageBack();
    await tester.pumpAndSettle();

    // 4. Projects groups tasks under status bands with keys and the Blocked flag.
    await tester.tap(find.byIcon(Icons.check_box_outlined));
    await tester.pumpAndSettle();
    expect(find.text('Design responsive navigation rail'), findsOneWidget);
    expect(find.text('Late only'), findsOneWidget);
    expect(find.text('In review'), findsWidgets);
    expect(find.text('WS-7'), findsOneWidget);
    expect(find.text('Blocked'), findsOneWidget);

    // 5. News lists announcements.
    await tester.tap(find.byIcon(Icons.campaign_outlined));
    await tester.pumpAndSettle();
    expect(
      find.text('Welcome to the AqOne & Dev Guild unified management portal'),
      findsOneWidget,
    );
  });

  testWidgets('Organization scope switching updates displayed records', (
    WidgetTester tester,
  ) async {
    useTallScreen(tester);
    final repo = SyntheticDataRepository();
    await tester.pumpWidget(TeamManagerApp(initialRepo: repo));
    await tester.pumpAndSettle();

    expect(repo.currentScope, equals('all'));
    await tester.tap(find.byIcon(Icons.check_box_outlined));
    await tester.pumpAndSettle();
    expect(find.text('Design responsive navigation rail'), findsOneWidget);
    expect(find.text('Setup automated linting and formatting pipeline'), findsOneWidget);

    repo.setScope('org-1');
    await tester.pumpAndSettle();
    expect(repo.currentScope, equals('org-1'));
    expect(find.text('Design responsive navigation rail'), findsOneWidget);
    expect(find.text('Setup automated linting and formatting pipeline'), findsNothing);

    repo.setScope('org-2');
    await tester.pumpAndSettle();
    expect(repo.currentScope, equals('org-2'));
    expect(find.text('Design responsive navigation rail'), findsNothing);
    expect(find.text('Setup automated linting and formatting pipeline'), findsOneWidget);
  });

  testWidgets(
    'Role-specific UI permissions: Member role hides management actions',
    (WidgetTester tester) async {
      final repo = SyntheticDataRepository();
      // Set to Member persona (Sam Taylor)
      repo.switchPersona(SyntheticDataRepository.userSam);

      await tester.pumpWidget(TeamManagerApp(initialRepo: repo));
      await tester.pumpAndSettle();

      // Sam owns two late tasks, and the home page says so in words.
      expect(find.textContaining('late.'), findsOneWidget);
      expect(find.text('7 days late'), findsOneWidget);

      await openMembers(tester);

      // FAB for invite member should NOT exist for Member role
      expect(find.byKey(const Key('btn-fab-invite')), findsNothing);
      await tester.pageBack();
      await tester.pumpAndSettle();

      // Switch to Projects
      await tester.tap(find.byIcon(Icons.check_box_outlined));
      await tester.pumpAndSettle();

      // FAB for task creation should NOT exist for Member role
      expect(find.byKey(const Key('btn-fab-task')), findsNothing);

      // Open Alex Rivera member detail
      await openMembers(tester);
      await tester.tap(find.text('Alex Rivera').first);
      await tester.pumpAndSettle();

      // Private notes field must NOT be in the widget tree for Member
      expect(find.byKey(const Key('input-member-notes')), findsNothing);
    },
  );

  testWidgets(
    'Disabled offline writes: mutation shows snackbar and rejects changes (UI-REQ-008)',
    (WidgetTester tester) async {
      final repo = SyntheticDataRepository();
      // Simulate offline mode
      repo.setOffline(true);

      await tester.pumpWidget(TeamManagerApp(initialRepo: repo));
      await tester.pumpAndSettle();

      // Verify offline banner is shown
      expect(
        find.text('Demo offline simulation. Changes disabled.'),
        findsOneWidget,
      );

      // Attempt mutation: invite member
      await openMembers(tester);

      await tester.tap(find.byKey(const Key('btn-fab-invite')));
      await tester.pumpAndSettle();

      // Enter email in dialog
      await tester.enterText(
        find.byType(TextFormField).first,
        'offline_test@example.com',
      );
      await tester.tap(find.text('Send invitation'));
      await tester.pumpAndSettle();

      // Verify rejection snackbar appears
      expect(
        find.text('Cannot invite members while offline (UI-REQ-008).'),
        findsOneWidget,
      );

      // Verify member was NOT added
      expect(
        repo.getScopedMembers().any(
          (m) => m.email == 'offline_test@example.com',
        ),
        isFalse,
      );
    },
  );

  testWidgets('Offline banner Retry returns the local demo to online state', (
    WidgetTester tester,
  ) async {
    final repo = SyntheticDataRepository()..setOffline(true);
    await tester.pumpWidget(TeamManagerApp(initialRepo: repo));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('btn-retry-sync')), findsOneWidget);
    await tester.tap(find.byKey(const Key('btn-retry-sync')));
    await tester.pumpAndSettle();

    expect(repo.isOffline, isFalse);
    expect(find.byKey(const Key('btn-retry-sync')), findsNothing);
  });

  testWidgets(
    '200 percent text scaling does not cause unhandled layout crash',
    (WidgetTester tester) async {
      final repo = SyntheticDataRepository();

      // Render with 2.0 text scaling
      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(
            size: Size(375, 667),
            textScaler: TextScaler.linear(2.0),
          ),
          child: TeamManagerApp(initialRepo: repo),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('for-you-headline')), findsOneWidget);
      expect(tester.takeException(), isNull);

      // Navigate to projects
      await tester.tap(find.byIcon(Icons.check_box_outlined));
      await tester.pumpAndSettle();

      expect(find.text('To do'), findsWidgets);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'Organization labels come from organization records for three or more teams',
    (WidgetTester tester) async {
      final repo = SyntheticDataRepository();
      await tester.pumpWidget(TeamManagerApp(initialRepo: repo));
      await tester.pumpAndSettle();

      // Scope switcher offers the combined scope plus every configured organization
      expect(repo.availableScopes.map((o) => o.name), [
        'All Organizations',
        'AqOne',
        'Dev Guild',
        'Harbor Robotics Club',
      ]);

      // Third organization tasks carry its stored name
      repo.setScope('org-3');
      await tester.tap(find.byIcon(Icons.check_box_outlined));
      await tester.pumpAndSettle();
      expect(
        find.text('Calibrate drive motors for regional qualifier'),
        findsOneWidget,
      );
      expect(find.text('Harbor Robotics Club'), findsAtLeastNWidgets(1));

      // Replacing the organization records relabels the same rows without code changes
      repo.setOrganizations(const [
        Org(id: 'org-1', name: 'Kestrel Bakery Co-op', status: 'active'),
        Org(id: 'org-2', name: 'Mossy Trail Runners', status: 'active'),
        Org(id: 'org-3', name: 'Zeta <Lab> & Co', status: 'active'),
        Org(id: 'org-4', name: 'Fourth Street Choir', status: 'active'),
      ]);
      await tester.pumpAndSettle();
      expect(find.text('Zeta <Lab> & Co'), findsAtLeastNWidgets(1));
      expect(find.text('Harbor Robotics Club'), findsNothing);
      expect(repo.availableScopes.length, 5);
    },
  );
}
