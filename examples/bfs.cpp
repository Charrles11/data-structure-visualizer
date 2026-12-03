#include <algorithm>
#include <deque>
#include <iostream>
#include <map>
#include <regex>
#include <set>
#include <string>
#include <utility>
#include <vector>

using std::string;
using Edge = std::pair<string, string>;
using Graph = std::map<string, std::vector<string>>;

struct Input {
    std::vector<string> nodes{"A", "B", "C", "D"};
    std::vector<Edge> edges{{"A", "B"}, {"A", "C"}, {"B", "D"}, {"C", "D"}};
    string start = "A";
    bool descending = false;
};

bool parseArguments(int argc, char* argv[], Input& input) {
    if (argc == 1) return true;
    if (argc < 5) return false;
    const string order = argv[1];
    if (order != "asc" && order != "desc") return false;

    input = {{}, {}, argv[2], order == "desc"};
    const std::regex label("[A-Za-z][A-Za-z0-9_]{0,5}");
    std::set<string> nodes;
    int i = 3;
    for (; i < argc && string(argv[i]) != "--"; ++i) {
        const string node = argv[i];
        if (!std::regex_match(node, label) || !nodes.insert(node).second) return false;
        input.nodes.push_back(node);
    }
    if (i == argc || nodes.empty() || nodes.size() > 8 || !nodes.count(input.start)) return false;

    std::set<Edge> edges;
    for (++i; i < argc; ++i) {
        const string token = argv[i];
        const auto delimiter = token.find('-');
        if (delimiter == string::npos) return false;
        const string from = token.substr(0, delimiter);
        const string to = token.substr(delimiter + 1);
        if (!nodes.count(from) || !nodes.count(to) || from == to) return false;
        if (!edges.emplace(std::min(from, to), std::max(from, to)).second) return false;
        input.edges.emplace_back(from, to);
    }
    return edges.size() <= 12;
}

Graph makeAdjacency(const Input& input) {
    Graph graph;
    for (const auto& node : input.nodes) graph[node] = {};
    for (const auto& [a, b] : input.edges) {
        graph[a].push_back(b);
        graph[b].push_back(a);
    }
    for (auto& entry : graph) {
        auto& neighbors = entry.second;
        std::sort(neighbors.begin(), neighbors.end());
        if (input.descending) std::reverse(neighbors.begin(), neighbors.end());
    }
    return graph;
}

void trace(const string& event, const string& node, const string& from,
           const std::deque<string>& queue) {
    std::cout << event << '|' << node << '|' << from << '|';
    for (auto it = queue.cbegin(); it != queue.cend(); ++it) {
        if (it != queue.cbegin()) std::cout << ',';
        std::cout << *it;
    }
    std::cout << '\n';
}

void bfs(const Input& input, const Graph& graph) {
    std::deque<string> queue;       // @bfs.init
    std::map<string, int> distance;  // @bfs.init
    std::map<string, string> parent; // @bfs.init
    trace("init", "", "", queue);

    distance[input.start] = 0;     // @bfs.enqueue
    queue.push_back(input.start); // @bfs.enqueue
    trace("enqueue", input.start, "", queue);

    while (!queue.empty()) {
        const string u = queue.front(); // @bfs.dequeue
        queue.pop_front();              // @bfs.dequeue
        trace("dequeue", u, "", queue);

        for (const auto& v : graph.at(u)) { // @bfs.check
            trace("check", v, u, queue);
            if (distance.count(v)) { // @bfs.skip
                trace("skip", v, u, queue);
                continue; // @bfs.skip
            }

            // Assigning the distance marks v as discovered before it enters the queue.
            distance[v] = distance.at(u) + 1; // @bfs.discover
            parent[v] = u;                    // @bfs.discover
            queue.push_back(v);              // @bfs.discover
            trace("discover", v, u, queue);
        }
        trace("processed", u, "", queue); // @bfs.processed
    }
    trace("finish", "", "", queue); // @bfs.finish

    std::cout << "node|distance|parent\n";
    for (const auto& node : input.nodes) {
        std::cout << node << '|';
        const auto found = distance.find(node);
        if (found == distance.end()) std::cout << "unreachable";
        else std::cout << found->second;
        const auto predecessor = parent.find(node);
        std::cout << '|' << (predecessor == parent.end() ? "-" : predecessor->second) << '\n';
    }
}

int main(int argc, char* argv[]) {
    Input input;
    if (!parseArguments(argc, argv, input)) {
        std::cerr << "Usage: bfs [asc|desc START NODE... -- EDGE...]\n";
        return 1;
    }
    bfs(input, makeAdjacency(input));
}
