namespace ServiceApp.Services;

public class PresenceService
{
    private readonly object _gate = new();
    private readonly Dictionary<(string Hub, string User), HashSet<string>> _connections = [];

    public bool AddConnection(string hub, string user, string connection)
    {
        lock (_gate)
        {
            var key = (hub, user);
            if (_connections.TryGetValue(key, out var connections))
            {
                connections.Add(connection);
                return false;
            }

            _connections.Add(key, [connection]);
            return true;
        }
    }

    public bool RemoveConnection(string hub, string user, string connection)
    {
        lock (_gate)
        {
            var key = (hub, user);
            if (!_connections.TryGetValue(key, out var connections) ||
                !connections.Remove(connection) || connections.Count > 0)
                return false;

            _connections.Remove(key);
            return true;
        }
    }

    public bool IsUserConnected(string hub, string user)
    {
        lock (_gate)
            return _connections.ContainsKey((hub, user));
    }
}
