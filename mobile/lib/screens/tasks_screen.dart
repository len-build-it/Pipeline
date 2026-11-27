import 'package:flutter/material.dart';
import '../data/synthetic_data.dart';
import '../models/models.dart';
import '../theme.dart';
import '../widgets/adaptive_action_fab.dart';
import '../widgets/studio.dart';
import '../data/app_repository.dart';

class TasksScreen extends StatefulWidget {
  final SyntheticDataRepository repo;

  /// True for the My tasks destination: only work assigned to the signed-in person.
  final bool mineOnly;

  const TasksScreen({super.key, required this.repo, this.mineOnly = false});

  @override
  State<TasksScreen> createState() => _TasksScreenState();
}

class _TasksScreenState extends State<TasksScreen> {
  String _search = '';
  String _statusFilter = 'all';
  String _priorityFilter = 'all';
  bool _overdueOnly = false;
  bool _showArchived = false;

  String get todayManila => manilaDay(0);

  @override
  Widget build(BuildContext context) {
    final isLead = widget.repo.isLeadInScope(widget.repo.currentScope);
    final largeText = MediaQuery.textScalerOf(context).scale(1) > 1.3;
    var tasks = widget.repo.getScopedTasks(includeArchived: _showArchived);
    if (widget.mineOnly) {
      tasks = tasks.where((t) => t.assignee == widget.repo.currentUser.id).toList();
    }

    if (_search.trim().isNotEmpty) {
      final q = _search.trim().toLowerCase();
      tasks = tasks.where((t) =>
        t.title.toLowerCase().contains(q) || t.description.toLowerCase().contains(q)
      ).toList();
    }

    if (_statusFilter != 'all') {
      tasks = _statusFilter == 'Blocked'
          ? tasks.where((t) => t.blocked).toList()
          : tasks.where((t) => workflowStatus(t.status) == _statusFilter).toList();
    }

    if (_priorityFilter != 'all') {
      tasks = tasks.where((t) => t.priority.toLowerCase() == _priorityFilter.toLowerCase()).toList();
    }

    if (_overdueOnly) {
      tasks = tasks.where((t) => isLate(t, todayManila)).toList();
    }

    return Scaffold(
      backgroundColor: widget.repo.isOffline
          ? AppColors.backgroundOffline
          : widget.repo.currentScope == 'all'
              ? AppColors.backgroundCombined
              : AppColors.background,
      floatingActionButton: isLead && !_showArchived && !widget.mineOnly
          ? AdaptiveActionFab(
              heroTag: 'fab-tasks',
              buttonKey: const Key('btn-fab-task'),
              label: 'New task',
              icon: const Icon(Icons.add_task),
              onPressed: () => _showCreateTaskDialog(context),
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
              shape: const StadiumBorder(),
            )
          : null,
      body: Column(
        children: [
          // Filter Bar
          Container(
            color: AppColors.surface,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            // Large text on a short phone: the filters scroll instead of
            // pushing the task list off screen.
            constraints: BoxConstraints(
              maxHeight: MediaQuery.sizeOf(context).height * 0.3,
            ),
            child: SingleChildScrollView(
              child: Column(
                children: [
                  TextField(
                    decoration: const InputDecoration(
                      hintText: 'Search tasks by title...',
                      prefixIcon: Icon(Icons.search, size: 20),
                      isDense: true,
                    ),
                    onChanged: (val) => setState(() => _search = val),
                  ),
                  const SizedBox(height: 8),
                  if (largeText) ...[
                    _statusFilterField(),
                    const SizedBox(height: 8),
                    _priorityFilterField(),
                  ] else
                    Row(
                      children: [
                        Expanded(child: _statusFilterField()),
                        const SizedBox(width: 8),
                        Expanded(child: _priorityFilterField()),
                      ],
                    ),
                  const SizedBox(height: 4),
                  Wrap(
                    spacing: 8,
                    runSpacing: 4,
                    children: [
                      FilterChip(
                        label: const Text('Late only', style: TextStyle(fontSize: 12)),
                        selected: _overdueOnly,
                        onSelected: (val) => setState(() => _overdueOnly = val),
                      ),
                      FilterChip(
                        label: const Text('Show archived', style: TextStyle(fontSize: 12)),
                        selected: _showArchived,
                        onSelected: (val) => setState(() => _showArchived = val),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),

          if (widget.repo.isOffline)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: AppColors.neutralBg, borderRadius: BorderRadius.circular(20)),
              child: const Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.lock_outline, color: AppColors.neutral),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Cached tasks are read-only. New tasks, status changes, and comments need a connection.',
                      style: TextStyle(color: AppColors.neutral, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
            ),

          // Tasks List
          Expanded(
            child: tasks.isEmpty
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(
                        'No tasks match active criteria.',
                        style: TextStyle(color: AppColors.textMuted),
                      ),
                    ),
                  )
                : ListView(
                    padding: EdgeInsets.fromLTRB(16, 8, 16, isLead && !_showArchived ? 104 : 16),
                    children: [
                      for (final status in taskStatuses)
                        if (tasks.any((t) => workflowStatus(t.status) == status)) ...[
                          StatusBand(status: status, count: tasks.where((t) => workflowStatus(t.status) == status).length),
                          for (final t in tasks.where((t) => workflowStatus(t.status) == status)) _taskRow(context, t),
                        ],
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _taskRow(BuildContext context, TaskItem t) {
    final late = isLate(t, todayManila);
    return Semantics(
      button: true,
      label: '${t.displayKey}, ${t.title}, ${workflowStatus(t.status)}${t.blocked ? ', blocked' : ''}, ${dueLabel(t, todayManila)}',
      excludeSemantics: true,
      child: InkWell(
        key: Key('task-row-${t.id}'),
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => TaskDetailScreen(repo: widget.repo, task: t)),
          ).then((_) => setState(() {}));
        },
        child: Container(
          constraints: const BoxConstraints(minHeight: 56),
          padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
          decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: AppColors.divider))),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 8,
                runSpacing: 4,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  KeyTag(t.displayKey),
                  if (t.blocked) const BlockedTag(),
                  Container(
                    padding: late ? const EdgeInsets.symmetric(horizontal: 6, vertical: 2) : EdgeInsets.zero,
                    decoration: late ? BoxDecoration(color: AppColors.dangerBg, borderRadius: BorderRadius.circular(8)) : null,
                    child: Text(
                      dueLabel(t, todayManila),
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: late ? AppColors.danger : AppColors.neutral),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                t.title,
                style: TextStyle(fontWeight: FontWeight.w600, decoration: t.archived ? TextDecoration.lineThrough : null),
              ),
              const SizedBox(height: 2),
              Text('${widget.repo.orgName(t.orgId)} · ${t.assigneeName}', style: const TextStyle(fontSize: 12, color: AppColors.textMuted)),
            ],
          ),
        ),
      ),
    );
  }

  Widget _statusFilterField() => DropdownButtonFormField<String>(
    initialValue: _statusFilter,
    isDense: true,
    isExpanded: true,
    decoration: const InputDecoration(labelText: 'Status'),
    items: const [
      DropdownMenuItem(value: 'all', child: Text('All statuses')),
      DropdownMenuItem(value: 'To do', child: Text('To do')),
      DropdownMenuItem(value: 'In progress', child: Text('In progress')),
      DropdownMenuItem(value: 'In review', child: Text('In review')),
      DropdownMenuItem(value: 'Done', child: Text('Done')),
      DropdownMenuItem(value: 'Blocked', child: Text('Blocked')),
    ],
    onChanged: (val) {
      if (val != null) setState(() => _statusFilter = val);
    },
  );

  Widget _priorityFilterField() => DropdownButtonFormField<String>(
    initialValue: _priorityFilter,
    isDense: true,
    isExpanded: true,
    decoration: const InputDecoration(labelText: 'Priority'),
    items: const [
      DropdownMenuItem(value: 'all', child: Text('All priorities')),
      DropdownMenuItem(value: 'Low', child: Text('Low')),
      DropdownMenuItem(value: 'Medium', child: Text('Medium')),
      DropdownMenuItem(value: 'High', child: Text('High')),
    ],
    onChanged: (val) {
      if (val != null) setState(() => _priorityFilter = val);
    },
  );

  void _showCreateTaskDialog(BuildContext context) {
    final titleController = TextEditingController();
    final descController = TextEditingController();
    String selectedOrg = widget.repo.defaultOrgId;
    String selectedPriority = 'Medium';
    final formKey = GlobalKey<FormState>();

    showDialog(
      context: context,
      builder: (dialogCtx) {
        return AlertDialog(
          title: const Text('Create New Task'),
          content: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextFormField(
                    controller: titleController,
                    decoration: const InputDecoration(labelText: 'Task Title *'),
                    validator: (val) {
                      if (val == null || val.trim().isEmpty) {
                        return 'Title is required';
                      }
                      if (val.trim().length > 160) return 'Max 160 characters';
                      return null;
                    },
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    initialValue: selectedOrg,
                    decoration: const InputDecoration(labelText: 'Organization *'),
                    items: widget.repo.organizations.map((o) {
                      return DropdownMenuItem(value: o.id, child: Text(o.name));
                    }).toList(),
                    onChanged: (val) {
                      if (val != null) selectedOrg = val;
                    },
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    initialValue: selectedPriority,
                    decoration: const InputDecoration(labelText: 'Priority'),
                    items: const [
                      DropdownMenuItem(value: 'Low', child: Text('Low')),
                      DropdownMenuItem(value: 'Medium', child: Text('Medium')),
                      DropdownMenuItem(value: 'High', child: Text('High')),
                    ],
                    onChanged: (val) {
                      if (val != null) selectedPriority = val;
                    },
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: descController,
                    decoration: const InputDecoration(labelText: 'Description (Optional)'),
                    maxLines: 2,
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogCtx),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () {
                if (widget.repo.isOffline) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Cannot create tasks while offline (UI-REQ-008).')),
                  );
                  Navigator.pop(dialogCtx);
                  return;
                }
                if (formKey.currentState?.validate() ?? false) {
                  widget.repo.createTask(
                    orgId: selectedOrg,
                    title: titleController.text.trim(),
                    description: descController.text.trim(),
                    priority: selectedPriority,
                  );
                  Navigator.pop(dialogCtx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Task created successfully in To do.')),
                  );
                  setState(() {});
                }
              },
              child: const Text('Create task'),
            ),
          ],
        );
      },
    );
  }
}

class TaskDetailScreen extends StatefulWidget {
  final SyntheticDataRepository repo;
  final TaskItem task;

  const TaskDetailScreen({super.key, required this.repo, required this.task});

  @override
  State<TaskDetailScreen> createState() => _TaskDetailScreenState();
}

class _TaskDetailScreenState extends State<TaskDetailScreen> {
  final _commentController = TextEditingController();
  bool _conflictSimulated = false;

  @override
  void dispose() {
    _commentController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isLead = widget.repo.isLeadInScope(widget.task.orgId);
    final isAssignee = widget.repo.currentUser.id == widget.task.assignee;
    final canUpdateStatus = (isLead || isAssignee) && !widget.task.archived;
    final canComment = !widget.task.archived;

    return Scaffold(
      backgroundColor: widget.repo.isOffline
          ? AppColors.backgroundOffline
          : widget.repo.currentScope == 'all'
              ? AppColors.backgroundCombined
              : AppColors.background,
      appBar: AppBar(
        title: Text(widget.task.title),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (_conflictSimulated)
              Container(
                margin: const EdgeInsets.only(bottom: 16),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.dangerBg,
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: AppColors.danger),
                ),
                child: const Text(
                  'Conflict: This task was modified by another user. Reload to view the latest version.',
                  style: TextStyle(color: AppColors.danger, fontWeight: FontWeight.bold),
                ),
              ),

            Row(
              children: [
                KeyTag(widget.task.displayKey),
                const SizedBox(width: 8),
                if (widget.task.blocked) const BlockedTag(),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    widget.repo.orgName(widget.task.orgId),
                    style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              widget.task.title,
              style: const TextStyle(fontFamily: AppFonts.display, fontSize: 24, fontWeight: FontWeight.w800, height: 1.15),
            ),
            const SizedBox(height: 14),
            WorkflowTrack(status: widget.task.status),
            const SizedBox(height: 16),

            // Details card
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    _buildRow('Status', workflowStatus(widget.task.status)),
                    const Divider(height: 20),
                    _buildRow('Priority', widget.task.priority),
                    const Divider(height: 20),
                    _buildRow('Assignee', widget.task.assigneeName),
                    const Divider(height: 20),
                    _buildRow('Due date', dueLabel(widget.task, manilaDay(0))),
                  ],
                ),
              ),
            ),

            const SizedBox(height: 16),

            // Description
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Description', style: TextStyle(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 6),
                    Text(
                      widget.task.description.isNotEmpty ? widget.task.description : 'No description provided.',
                      style: const TextStyle(height: 1.5),
                    ),
                  ],
                ),
              ),
            ),

            const SizedBox(height: 16),

            if (widget.repo.isOffline) ...[
              const SizedBox(height: 16),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: AppColors.neutralBg, borderRadius: BorderRadius.circular(20)),
                child: const Text(
                  'Cached task details are read-only. Reconnect before changing status or posting comments.',
                  style: TextStyle(color: AppColors.neutral, fontWeight: FontWeight.w600),
                ),
              ),
            ],

            // Status Update Control
            if (canUpdateStatus)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Update Status', style: TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: DropdownButtonFormField<String>(
                              initialValue: workflowStatus(widget.task.status),
                              items: [
                                for (final status in taskStatuses)
                                  DropdownMenuItem(value: status, child: Text(status)),
                              ],
                              onChanged: (val) {
                                if (val != null) {
                                  if (widget.repo.isOffline) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(content: Text('Cannot update status while offline (UI-REQ-008).')),
                                    );
                                    return;
                                  }
                                  widget.repo.updateTaskStatus(widget.task.id, val);
                                  setState(() {});
                                }
                              },
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),

            const SizedBox(height: 16),

            // Demo-only conflict check (UI-REQ-014): never shown in a real signed-in session.
            if (widget.repo is! AppRepository) OutlinedButton(
              key: const Key('btn-conflict-sim'),
              onPressed: () {
                setState(() {
                  _conflictSimulated = true;
                });
              },
              child: const Text('Simulate edit conflict (demo)'),
            ),

            const SizedBox(height: 24),

            // Comments
            Text(
              'Comments (${widget.task.comments.length})',
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
            ),
            const SizedBox(height: 8),

            if (widget.task.comments.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 8),
                child: Text('No comments yet.', style: TextStyle(color: AppColors.textMuted)),
              )
            else
              ...widget.task.comments.map((c) {
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(c.authorName, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                            Text(c.createdAt, style: const TextStyle(color: AppColors.textMuted, fontSize: 11)),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(c.body, style: const TextStyle(fontSize: 14)),
                      ],
                    ),
                  ),
                );
              }),

            if (canComment) ...[
              const SizedBox(height: 8),
              TextField(
                controller: _commentController,
                decoration: const InputDecoration(hintText: 'Add a comment...'),
                maxLines: 2,
              ),
              const SizedBox(height: 8),
              ElevatedButton(
                onPressed: () {
                  if (widget.repo.isOffline) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Cannot post comments while offline (UI-REQ-008).')),
                    );
                    return;
                  }
                  final body = _commentController.text.trim();
                  if (body.isNotEmpty) {
                    widget.repo.addTaskComment(widget.task.id, body);
                    _commentController.clear();
                    setState(() {});
                  }
                },
                child: const Text('Post comment'),
              ),
            ],

            if (isLead && !widget.task.archived) ...[
              const SizedBox(height: 24),
              ElevatedButton(
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.danger),
                onPressed: () {
                  showDialog(
                    context: context,
                    builder: (ctx) => AlertDialog(
                      title: const Text('Archive Task'),
                      content: const Text('Archived tasks become read-only and disappear from active lists.'),
                      actions: [
                        TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
                        ElevatedButton(
                          style: ElevatedButton.styleFrom(backgroundColor: AppColors.danger),
                          onPressed: () {
                            Navigator.pop(ctx);
                            widget.repo.archiveTask(widget.task.id);
                            Navigator.pop(context);
                          },
                          child: const Text('Archive'),
                        ),
                      ],
                    ),
                  );
                },
                child: const Text('Archive Task'),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildRow(String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: const TextStyle(color: AppColors.textMuted, fontWeight: FontWeight.w600)),
        Text(value, style: const TextStyle(fontWeight: FontWeight.w700)),
      ],
    );
  }
}
